-- Company-specific read-only copy of the clean directory and original guesses.
-- No source mailing rows or master club records are edited by review actions.
begin;
create table public.portal_club_directory (
 uid text primary key,
 club_name text not null,
 nation text,
 postcode text,
 address text,
 operating_status text,
 website text,
 snapshot_sha256 text not null check (snapshot_sha256 ~ '^[0-9a-f]{64}$')
);
create table public.portal_club_match_candidates (
 legacy_subscription_id uuid not null references public.portal_legacy_subscriptions(id) on delete restrict,
 club_uid text not null references public.portal_club_directory(uid) on delete restrict,
 candidate_rank integer not null check(candidate_rank between 1 and 4),
 evidence text,
 primary key(legacy_subscription_id,club_uid)
);
create index portal_club_candidates_reverse_idx on public.portal_club_match_candidates(club_uid,legacy_subscription_id);
-- A complete effective snapshot per review. The most recent one is used for
-- administration/export; previous versions, automated matches and originals remain intact.
create table public.portal_legacy_record_edits (
 id uuid primary key default gen_random_uuid(),
 revision_no bigint generated always as identity unique,
 legacy_subscription_id uuid not null references public.portal_legacy_subscriptions(id) on delete restrict,
 actor_id uuid not null references auth.users(id) on delete restrict,
 changed_at timestamptz not null default clock_timestamp(),
 reason text not null check(length(reason) between 1 and 500),
 recipient_name text check(length(recipient_name)<=200),
 email text check(length(email)<=254),
 club_name text check(length(club_name)<=300),
 job_title text check(length(job_title)<=150),
 address text check(length(address)<=2000),
 postcode text check(length(postcode)<=32),
 club_uid text references public.portal_club_directory(uid),
 match_status text,
 match_evidence text
);
create index portal_legacy_record_edits_latest_idx on public.portal_legacy_record_edits(legacy_subscription_id,revision_no desc);
do $$ declare t text; begin
 foreach t in array array['portal_club_directory','portal_club_match_candidates','portal_legacy_record_edits'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on public.%I to service_role',t);
 end loop;
end $$;
revoke all on sequence public.portal_legacy_record_edits_revision_no_seq from public,anon,authenticated,service_role;
grant usage on sequence public.portal_legacy_record_edits_revision_no_seq to service_role;

create or replace view public.portal_original_subscriber_list with (security_invoker=true) as
 select l.id,x.recipient_name,x.email,x.club_name,x.job_title,x.address,x.postcode,
 l.magazine,l.medium,l.imported_at,x.club_uid as suggested_club_uid,x.match_status as club_match_status,
 nullif(btrim(x.email),'') is not null as has_email,
 exists(select 1 from public.portal_subscriptions s where s.legacy_subscription_id=l.id) as is_registered,
 coalesce(nullif(btrim(x.job_title),''),'Not specified') as filter_job_title,
 coalesce(nullif(btrim(x.match_status),''),'Not specified') as filter_club_match,
 nullif(btrim(x.club_uid),'') is not null as club_matched,
 l.club_match_status as original_match_status,
 case when e.id is not null then e.match_evidence else r.match_evidence end as match_evidence,r.role_source_field,
 e.id as manual_revision_id,
 md5(jsonb_build_array(lower(btrim(coalesce(x.club_name,''))),regexp_replace(upper(coalesce(x.postcode,'')),'[^A-Z0-9]','','g'),
   case when nullif(btrim(x.club_name),'') is null or nullif(btrim(x.postcode),'') is null then l.id::text else '' end)::text) as matching_group_key
 from public.portal_legacy_subscriptions l
 left join public.portal_legacy_reconciliation r on r.legacy_subscription_id=l.id
 left join lateral (select * from public.portal_legacy_record_edits t where t.legacy_subscription_id=l.id order by t.revision_no desc limit 1) e on true
 cross join lateral (select
  case when e.id is not null then e.recipient_name else l.recipient_name end as recipient_name,
  case when e.id is not null then e.email else l.email end as email,
  case when e.id is not null then e.club_name else l.club_name end as club_name,
  case when e.id is not null then e.job_title else coalesce(nullif(btrim(l.job_title),''),r.derived_job_title) end as job_title,
  case when e.id is not null then e.address
       when r.derived_job_title is not null
        and lower(left(l.address,length(btrim(l.source_fields->>r.role_source_field))+2))=lower(btrim(l.source_fields->>r.role_source_field)||', ')
       then substring(l.address from length(btrim(l.source_fields->>r.role_source_field))+3)
       else l.address end as address,
  case when e.id is not null then e.postcode else l.postcode end as postcode,
  case when e.id is not null then e.club_uid else coalesce(r.revised_club_uid,l.suggested_club_uid) end as club_uid,
  case when e.id is not null then e.match_status else coalesce(r.revised_match_status,l.club_match_status) end as match_status
 ) x;

create view public.portal_unmatched_club_groups with (security_invoker=true) as
 select matching_group_key as group_key,min(club_name) as club_name,min(postcode) as postcode,
 count(*) as record_count,count(*) filter(where magazine='tgb') as tgb_count,
 count(*) filter(where magazine='gk') as gk_count,
 string_agg(distinct coalesce(club_match_status,'Not specified'),', ' order by coalesce(club_match_status,'Not specified')) as match_status
 from public.portal_original_subscriber_list where not club_matched group by matching_group_key;

create view public.portal_unmatched_club_candidates with (security_invoker=true) as
 select v.matching_group_key as group_key,c.club_uid,min(c.candidate_rank) as candidate_rank,
 (array_agg(c.evidence order by c.candidate_rank,c.legacy_subscription_id))[1] as evidence,
 count(*) as record_count
 from public.portal_original_subscriber_list v join public.portal_club_match_candidates c on c.legacy_subscription_id=v.id
 where not v.club_matched group by v.matching_group_key,c.club_uid;

create view public.portal_unlinked_directory_clubs with (security_invoker=true) as
 select d.*,coalesce(s.candidate_groups,0) as candidate_groups
 from public.portal_club_directory d
 left join (select club_uid,count(*) as candidate_groups from public.portal_unmatched_club_candidates group by club_uid) s on s.club_uid=d.uid
 where not exists(select 1 from public.portal_original_subscriber_list v where v.suggested_club_uid=d.uid);

do $$ declare t text; begin
 foreach t in array array['portal_original_subscriber_list','portal_unmatched_club_groups','portal_unmatched_club_candidates','portal_unlinked_directory_clubs'] loop
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select on public.%I to service_role',t);
 end loop;
end $$;

-- Admins may correct all editable contact fields. Readers may correct only
-- their own actively linked legacy record's recipient, role and mailing address.
-- Changing a club's name through an admin contact edit clears its provisional
-- UID for deliberate re-matching. Neither editing nor matching changes subscriptions.
create function public.portal_save_record_edit(actor uuid, record_id uuid, expected_revision uuid, details jsonb, edit_reason text)
returns text language plpgsql security invoker set search_path='' as $$
declare v public.portal_original_subscriber_list%rowtype; is_admin boolean; n text; j text; a text; p text; em text; cn text; uid text; ms text; evidence text;
begin
 is_admin:=public.portal_is_admin(actor);
 if not is_admin and not exists(select 1 from public.portal_subscriptions s where s.user_id=actor and s.legacy_subscription_id=record_id and s.status='active') then return 'forbidden'; end if;
 if jsonb_typeof(details) is distinct from 'object' or edit_reason is null or length(btrim(edit_reason)) not between 1 and 500 then return 'invalid'; end if;
 if exists(select 1 from jsonb_object_keys(details) k where k not in ('recipient_name','job_title','address','postcode','email','club_name') or (not is_admin and k in ('email','club_name'))) then return 'invalid'; end if;
 if exists(select 1 from jsonb_each(details) x where jsonb_typeof(x.value) not in ('string','null')) then return 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtextextended(record_id::text,0));
 select * into v from public.portal_original_subscriber_list where id=record_id;
 if not found then return 'not_found'; end if;
 if v.manual_revision_id is distinct from expected_revision then return 'conflict'; end if;
 n:=case when details ? 'recipient_name' then nullif(btrim(details->>'recipient_name'),'') else v.recipient_name end;
 j:=case when details ? 'job_title' then nullif(btrim(details->>'job_title'),'') else v.job_title end;
 a:=case when details ? 'address' then nullif(btrim(details->>'address'),'') else v.address end;
 p:=case when details ? 'postcode' then nullif(btrim(details->>'postcode'),'') else v.postcode end;
 em:=case when details ? 'email' then nullif(lower(btrim(details->>'email')),'') else v.email end;
 cn:=case when details ? 'club_name' then nullif(btrim(details->>'club_name'),'') else v.club_name end;
 if n is null or length(n)>200 or length(j)>150 or length(a)>2000 or length(p)>32 or length(em)>254 or length(cn)>300 then return 'invalid'; end if;
 if v.medium='print' and a is null then return 'invalid'; end if;
 if details ? 'email' and em is not null and em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then return 'invalid'; end if;
 uid:=v.suggested_club_uid; ms:=v.club_match_status; evidence:=v.match_evidence;
 if cn is distinct from v.club_name then uid:=null;ms:='Needs club review';evidence:=null;end if;
 if row(n,em,cn,j,a,p,uid,ms) is not distinct from row(v.recipient_name,v.email,v.club_name,v.job_title,v.address,v.postcode,v.suggested_club_uid,v.club_match_status) then return 'unchanged';end if;
 insert into public.portal_legacy_record_edits(legacy_subscription_id,actor_id,reason,recipient_name,email,club_name,job_title,address,postcode,club_uid,match_status,match_evidence)
 values(record_id,actor,btrim(edit_reason),n,em,cn,j,a,p,uid,ms,evidence);
 return 'saved';
end $$;

-- Group matching is all-or-nothing: per-row optimistic revisions and ordered
-- advisory locks prevent overwriting a concurrent admin/reader correction.
create function public.portal_apply_club_match(actor uuid, targets jsonb, target_uid text, edit_reason text)
returns text language plpgsql security invoker set search_path='' as $$
declare t record; v public.portal_original_subscriber_list%rowtype; n integer;
begin
 if not public.portal_is_admin(actor) then return 'forbidden';end if;
 if jsonb_typeof(targets) is distinct from 'array' or edit_reason is null or length(btrim(edit_reason)) not between 1 and 500 then return 'invalid';end if;
 n:=jsonb_array_length(targets);
 if n<1 or n>100 or (select count(distinct x.id) from jsonb_to_recordset(targets) as x(id uuid,expected_revision uuid))<>n then return 'invalid';end if;
 if target_uid is not null and not exists(select 1 from public.portal_club_directory d where d.uid=target_uid) then return 'invalid';end if;
 for t in select * from jsonb_to_recordset(targets) as x(id uuid,expected_revision uuid) order by x.id loop
  perform pg_advisory_xact_lock(hashtextextended(t.id::text,0));
  select * into v from public.portal_original_subscriber_list where id=t.id;
  if not found then return 'not_found';end if;
  if v.manual_revision_id is distinct from t.expected_revision then return 'conflict';end if;
 end loop;
 for t in select * from jsonb_to_recordset(targets) as x(id uuid,expected_revision uuid) order by x.id loop
  select * into v from public.portal_original_subscriber_list where id=t.id;
  insert into public.portal_legacy_record_edits(legacy_subscription_id,actor_id,reason,recipient_name,email,club_name,job_title,address,postcode,club_uid,match_status,match_evidence)
  values(v.id,actor,btrim(edit_reason),v.recipient_name,v.email,v.club_name,v.job_title,v.address,v.postcode,target_uid,
    case when target_uid is null then 'Needs club review' else 'Manual match' end,
    case when target_uid is null then null else 'Club UID selected by an authorised administrator.' end);
 end loop;
 return 'saved';
end $$;
revoke all on function public.portal_save_record_edit(uuid,uuid,uuid,jsonb,text),public.portal_apply_club_match(uuid,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.portal_save_record_edit(uuid,uuid,uuid,jsonb,text),public.portal_apply_club_match(uuid,jsonb,text,text) to service_role;
commit;
