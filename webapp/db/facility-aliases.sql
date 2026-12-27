begin;
alter table public.portal_facility_revisions add column operator_group text check(length(operator_group)<=200);
create table public.portal_facility_aliases (
 facility_uid text not null references public.portal_club_directory(uid) on delete restrict,
 alias_name text not null check(length(btrim(alias_name)) between 2 and 300),
 alias_key text generated always as (regexp_replace(lower(alias_name),'[^a-z0-9]','','g')) stored,
 alias_type text not null check(alias_type in ('Trading name','Historical name','Alternative name')),
 evidence text not null check(length(btrim(evidence)) between 1 and 2000),
 actor_id uuid references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 primary key(facility_uid,alias_key),
 check(length(alias_key)>=2)
);
create index portal_facility_alias_key_idx on public.portal_facility_aliases(alias_key);
alter table public.portal_facility_aliases enable row level security;
revoke all on public.portal_facility_aliases from public,anon,authenticated,service_role;
grant select,insert on public.portal_facility_aliases to service_role;
create function public.portal_add_facility_alias(actor uuid,target_uid text,alias_text text,kind text,reason text)
returns text language plpgsql security invoker set search_path='' as $$
begin
 if not public.portal_is_admin(actor) then return 'forbidden';end if;
 if not exists(select 1 from public.portal_club_directory where uid=target_uid)
 or alias_text is null or length(btrim(alias_text)) not between 2 and 300 or length(regexp_replace(lower(alias_text),'[^a-z0-9]','','g'))<2
 or kind is null or kind not in ('Trading name','Historical name','Alternative name')
 or reason is null or length(btrim(reason)) not between 1 and 2000 then return 'invalid';end if;
 insert into public.portal_facility_aliases(facility_uid,alias_name,alias_type,evidence,actor_id)
 values(target_uid,btrim(alias_text),kind,btrim(reason),actor)
 on conflict (facility_uid,alias_key) do nothing;
 if not found then return 'duplicate';end if;
 return 'saved';
end $$;
revoke all on function public.portal_add_facility_alias(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.portal_add_facility_alias(uuid,text,text,text,text) to service_role;

insert into public.portal_facility_aliases(facility_uid,alias_name,alias_type,evidence)
values ('GOLF-ENG-100002','Playgolf Abbey Moor','Trading name','Official facility website lists Playgolf Abbey Moor, Green Lane, Addlestone, KT15 2XU: https://playgolfabbeymoor.com/get-in-touch/ ; same name and address confirmed by council licensing register: https://www.runnymede.gov.uk/downloads/file/1174/public-register-of-premises-licences ; administrator already linked the original mailing record.');

create or replace view public.portal_facilities with (security_invoker=true) as
with base as (
 select d.*, (s.uid is not null) as imported,
 case when d.postcode ~* '^JE[0-9]' then 'Jersey' when d.postcode ~* '^GY[0-9]' then 'Guernsey' when d.postcode ~* '^IM[0-9]' then 'Isle of Man'
 when d.nation='Republic of Ireland' then 'Republic of Ireland' when d.nation in ('England','Scotland','Wales','Northern Ireland') then 'United Kingdom' end as inferred_country,
 r.id revision_id,r.facility_type,r.ownership_type,r.affiliation_status,r.national_union,r.nation as revised_nation,r.country as revised_country,r.operating_status as revised_operating_status,r.verified_at,r.evidence,r.changed_at,r.operator_group
 from public.portal_club_directory d left join public.portal_club_directory_original_snapshot s on s.uid=d.uid
 left join lateral (select * from public.portal_facility_revisions fr where fr.facility_uid=d.uid order by fr.revision_no desc limit 1) r on true
)
select uid,club_name,postcode,address,website,snapshot_sha256,
 coalesce(revised_nation,case when inferred_country in ('Jersey','Guernsey','Isle of Man') then inferred_country else nation end) as nation,
 coalesce(revised_country,inferred_country) as country,
 case when coalesce(revised_country,inferred_country) in ('United Kingdom','Jersey','Guernsey','Isle of Man') then 'UK, CI & IOM'
 when coalesce(revised_country,inferred_country)='Republic of Ireland' then 'Republic of Ireland'
 when coalesce(revised_country,inferred_country) is not null then 'Overseas' end as circulation_region,
 case when imported then nation end as source_union_nation,
 coalesce(facility_type,'Unknown') as facility_type,coalesce(ownership_type,'Unknown') as ownership_type,
 case when revision_id is not null then affiliation_status when imported then 'Affiliated' else 'Unknown' end as affiliation_status,
 case when revision_id is not null then national_union when imported then case nation when 'England' then 'England Golf' when 'Scotland' then 'Scottish Golf' when 'Wales' then 'Wales Golf' when 'Northern Ireland' then 'Golf Ireland' when 'Republic of Ireland' then 'Golf Ireland' end end as national_union,
 case when imported then 'National union import' else 'Administrator added' end as record_source,
 coalesce(revised_operating_status,operating_status,'Unknown / not verified') as operating_status,
 verified_at,revision_id,evidence,changed_at,operator_group
from base;

create or replace function public.portal_save_facility(actor uuid,target_uid text,expected_revision uuid,details jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare f public.portal_facilities%rowtype; new_uid text; nm text; pc text; adr text; site text; ty text; ow text; af text; un text; na text; co text; op text; ev text; verify boolean; check_name text; operator_name text;
begin
 if not public.portal_is_admin(actor) then return jsonb_build_object('status','forbidden');end if;
 if jsonb_typeof(details) is distinct from 'object' then return jsonb_build_object('status','invalid');end if;
 nm:=nullif(btrim(details->>'club_name'),'');pc:=nullif(upper(btrim(details->>'postcode')),'');adr:=nullif(btrim(details->>'address'),'');site:=nullif(btrim(details->>'website'),'');
 ty:=details->>'facility_type';ow:=details->>'ownership_type';af:=details->>'affiliation_status';un:=nullif(btrim(details->>'national_union'),'');na:=nullif(btrim(details->>'nation'),'');co:=nullif(btrim(details->>'country'),'');op:=details->>'operating_status';ev:=nullif(btrim(details->>'evidence'),'');verify:=coalesce(details->>'verified','false')='true';operator_name:=nullif(btrim(details->>'operator_group'),'');
 if ty is null or ty not in ('Golf club','Golf centre','Golf resort','Golf course','Driving range','Golf academy','Indoor golf centre','Other','Unknown')
 or ow is null or ow not in ('Private','Members-owned','Municipal','Commercial','Other','Unknown')
 or af is null or af not in ('Affiliated','Unaffiliated','Unknown')
 or (af='Affiliated' and un is null) or (af='Unaffiliated' and un is not null) or length(un)>150
 or na is null or length(na)>100 or co is null or length(co)>100 or op is null or op not in ('Active','Closed','Temporarily closed','Unknown / not verified')
 or ev is null or length(ev)>2000 or length(operator_name)>200 then return jsonb_build_object('status','invalid');end if;
 if target_uid is null then
  if nm is null or length(nm)>300 or adr is null or length(adr)>2000 or length(pc)>32 or length(site)>500 or (site is not null and site !~* '^https?://[^[:space:]]+$') then return jsonb_build_object('status','invalid');end if;
  check_name:=regexp_replace(lower(nm),'[^a-z0-9]','','g');
  if length(check_name)<2 then return jsonb_build_object('status','invalid');end if;
  perform pg_advisory_xact_lock(hashtextextended('facility:'||check_name,0));
  select * into f from public.portal_facilities d where (regexp_replace(lower(d.club_name),'[^a-z0-9]','','g')=check_name or exists(select 1 from public.portal_facility_aliases a where a.facility_uid=d.uid and a.alias_key=check_name)) and
   (regexp_replace(upper(coalesce(d.postcode,'')),'[^A-Z0-9]','','g')=regexp_replace(upper(coalesce(pc,'')),'[^A-Z0-9]','','g') or d.postcode is null or pc is null)
   and lower(coalesce(d.country,co))=lower(co) limit 1;
  if found then return jsonb_build_object('status','duplicate','uid',f.uid);end if;
  new_uid:='GOLF-ADD-'||nextval('public.portal_facility_uid_seq'::regclass)::text;
  insert into public.portal_club_directory(uid,club_name,nation,postcode,address,website,operating_status,snapshot_sha256)
  values(new_uid,nm,na,pc,adr,site,op,encode(sha256(convert_to(jsonb_build_array(new_uid,nm,na,pc,adr,ev)::text,'UTF8')),'hex'));
 else
  perform pg_advisory_xact_lock(hashtextextended('facility-edit:'||target_uid,0));
  select * into f from public.portal_facilities where uid=target_uid;
  if not found then return jsonb_build_object('status','not_found');end if;
  if f.revision_id is distinct from expected_revision then return jsonb_build_object('status','conflict');end if;
  new_uid:=f.uid;
 end if;
 insert into public.portal_facility_revisions(facility_uid,actor_id,facility_type,ownership_type,affiliation_status,national_union,nation,country,operating_status,verified_at,evidence,operator_group)
 values(new_uid,actor,ty,ow,af,un,na,co,op,case when verify then now() end,ev,operator_name);
 return jsonb_build_object('status','saved','uid',new_uid);
end $$;

create view public.portal_facility_search with (security_invoker=true) as
select f.*,coalesce(a.alias_names,'') as alias_names
from public.portal_facilities f left join lateral (
 select string_agg(alias_name,' | ' order by alias_name) as alias_names from public.portal_facility_aliases a where a.facility_uid=f.uid
) a on true;
revoke all on public.portal_facility_search from public,anon,authenticated,service_role;
grant select on public.portal_facility_search to service_role;

-- An alias produces review evidence only with the same full postcode.
-- Even when multiple directory identities share that postcode, no alias
-- auto-links a record. Historical candidates remain available for audit.
create or replace view public.portal_review_club_candidates with (security_invoker=true) as
with base as (
 select c.legacy_subscription_id,c.club_uid,c.candidate_rank,c.evidence
 from public.portal_club_match_candidates c join public.portal_original_subscriber_list v on v.id=c.legacy_subscription_id
 join public.portal_club_directory d on d.uid=c.club_uid
 where nullif(regexp_replace(upper(coalesce(v.postcode,'')),'[^A-Z0-9]','','g'),'')=regexp_replace(upper(coalesce(d.postcode,'')),'[^A-Z0-9]','','g')
 or (length(regexp_replace(lower(coalesce(v.club_name,'')),'[^a-z0-9]','','g'))>6 and regexp_replace(lower(coalesce(v.club_name,'')),'[^a-z0-9]','','g')=regexp_replace(lower(d.club_name),'[^a-z0-9]','','g'))
), aliases as (
 select v.id legacy_subscription_id,d.uid club_uid,1::integer candidate_rank,('Saved '||lower(a.alias_type)||' + same postcode: '||a.alias_name) evidence
 from public.portal_original_subscriber_list v join public.portal_facility_aliases a on a.alias_key=regexp_replace(lower(coalesce(v.club_name,'')),'[^a-z0-9]','','g')
 join public.portal_club_directory d on d.uid=a.facility_uid
 where nullif(regexp_replace(upper(coalesce(v.postcode,'')),'[^A-Z0-9]','','g'),'')=regexp_replace(upper(coalesce(d.postcode,'')),'[^A-Z0-9]','','g')
)
select * from aliases union all select b.* from base b where not exists(select 1 from aliases a where a.legacy_subscription_id=b.legacy_subscription_id and a.club_uid=b.club_uid);
commit;
