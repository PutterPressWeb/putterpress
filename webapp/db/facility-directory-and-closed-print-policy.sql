begin;
-- The operational directory retains its established identity and FK relationships.
-- A separate immutable copy preserves every originally imported master row.
create table public.portal_club_directory_original_snapshot (like public.portal_club_directory including all);
insert into public.portal_club_directory_original_snapshot select * from public.portal_club_directory;
alter table public.portal_club_directory_original_snapshot enable row level security;
revoke all on public.portal_club_directory_original_snapshot from public,anon,authenticated,service_role;
grant select on public.portal_club_directory_original_snapshot to service_role;

create sequence public.portal_facility_uid_seq;
create table public.portal_facility_revisions (
 id uuid primary key default gen_random_uuid(),
 revision_no bigint generated always as identity unique,
 facility_uid text not null references public.portal_club_directory(uid) on delete restrict,
 actor_id uuid references auth.users(id) on delete restrict,
 changed_at timestamptz not null default now(),
 facility_type text not null check(facility_type in ('Golf club','Golf centre','Golf resort','Golf course','Driving range','Golf academy','Indoor golf centre','Other','Unknown')),
 ownership_type text not null check(ownership_type in ('Private','Members-owned','Municipal','Commercial','Other','Unknown')),
 affiliation_status text not null check(affiliation_status in ('Affiliated','Unaffiliated','Unknown')),
 national_union text check(length(national_union)<=150),
 nation text not null check(length(trim(nation)) between 1 and 100),
 country text not null check(length(trim(country)) between 1 and 100),
 operating_status text not null check(operating_status in ('Active','Closed','Temporarily closed','Unknown / not verified')),
 verified_at timestamptz,
 evidence text not null check(length(trim(evidence)) between 1 and 2000),
 check((affiliation_status='Affiliated' and national_union is not null and trim(national_union)<>'') or (affiliation_status='Unaffiliated' and national_union is null) or affiliation_status='Unknown')
);
create index portal_facility_revisions_latest_idx on public.portal_facility_revisions(facility_uid,revision_no desc);
alter table public.portal_facility_revisions enable row level security;
revoke all on public.portal_facility_revisions from public,anon,authenticated,service_role;
revoke all on sequence public.portal_facility_uid_seq,public.portal_facility_revisions_revision_no_seq from public,anon,authenticated,service_role;
grant select,insert on public.portal_facility_revisions to service_role;
grant usage on sequence public.portal_facility_uid_seq,public.portal_facility_revisions_revision_no_seq to service_role;
-- Service role may insert new identities but never update/delete the master or snapshot.
grant insert on public.portal_club_directory to service_role;
create or replace function public.portal_guard_new_facility_identity()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.uid !~ '^GOLF-ADD-[0-9]+$' then
  raise exception using errcode='23514',message='New facilities require a new directory UID';
 end if;
 if exists(select 1 from public.portal_club_directory_original_snapshot s where s.snapshot_sha256=new.snapshot_sha256) then
  raise exception using errcode='23514',message='An added facility cannot use the original import provenance';
 end if;
 return new;
end $$;
create trigger portal_new_facility_identity before insert on public.portal_club_directory for each row execute function public.portal_guard_new_facility_identity();
revoke all on function public.portal_guard_new_facility_identity() from public,anon,authenticated;

create view public.portal_facilities with (security_invoker=true) as
with base as (
 select d.*, (s.uid is not null) as imported,
 case when d.postcode ~* '^JE[0-9]' then 'Jersey' when d.postcode ~* '^GY[0-9]' then 'Guernsey' when d.postcode ~* '^IM[0-9]' then 'Isle of Man'
 when d.nation='Republic of Ireland' then 'Republic of Ireland' when d.nation in ('England','Scotland','Wales','Northern Ireland') then 'United Kingdom' end as inferred_country,
 r.id revision_id,r.facility_type,r.ownership_type,r.affiliation_status,r.national_union,r.nation as revised_nation,r.country as revised_country,r.operating_status as revised_operating_status,r.verified_at,r.evidence,r.changed_at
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
 verified_at,revision_id,evidence,changed_at
from base;
revoke all on public.portal_facilities from public,anon,authenticated,service_role;
grant select on public.portal_facilities to service_role;

-- A duplicate name at the same postcode is rejected. Shared postcodes alone
-- are not duplicates. Creation and provenance are written in one transaction.
create function public.portal_save_facility(actor uuid,target_uid text,expected_revision uuid,details jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare f public.portal_facilities%rowtype; new_uid text; nm text; pc text; adr text; site text; ty text; ow text; af text; un text; na text; co text; op text; ev text; verify boolean; check_name text;
begin
 if not public.portal_is_admin(actor) then return jsonb_build_object('status','forbidden');end if;
 if jsonb_typeof(details) is distinct from 'object' then return jsonb_build_object('status','invalid');end if;
 nm:=nullif(btrim(details->>'club_name'),'');pc:=nullif(upper(btrim(details->>'postcode')),'');adr:=nullif(btrim(details->>'address'),'');site:=nullif(btrim(details->>'website'),'');
 ty:=details->>'facility_type';ow:=details->>'ownership_type';af:=details->>'affiliation_status';un:=nullif(btrim(details->>'national_union'),'');na:=nullif(btrim(details->>'nation'),'');co:=nullif(btrim(details->>'country'),'');op:=details->>'operating_status';ev:=nullif(btrim(details->>'evidence'),'');verify:=coalesce(details->>'verified','false')='true';
 if ty is null or ty not in ('Golf club','Golf centre','Golf resort','Golf course','Driving range','Golf academy','Indoor golf centre','Other','Unknown')
 or ow is null or ow not in ('Private','Members-owned','Municipal','Commercial','Other','Unknown')
 or af is null or af not in ('Affiliated','Unaffiliated','Unknown')
 or (af='Affiliated' and un is null) or (af='Unaffiliated' and un is not null) or length(un)>150
 or na is null or length(na)>100 or co is null or length(co)>100 or op is null or op not in ('Active','Closed','Temporarily closed','Unknown / not verified')
 or ev is null or length(ev)>2000 then return jsonb_build_object('status','invalid');end if;
 if target_uid is null then
  if nm is null or length(nm)>300 or adr is null or length(adr)>2000 or length(pc)>32 or length(site)>500 or (site is not null and site !~* '^https?://[^[:space:]]+$') then return jsonb_build_object('status','invalid');end if;
  check_name:=regexp_replace(lower(nm),'[^a-z0-9]','','g');
  if length(check_name)<2 then return jsonb_build_object('status','invalid');end if;
  perform pg_advisory_xact_lock(hashtextextended('facility:'||check_name,0));
  select * into f from public.portal_facilities d where regexp_replace(lower(d.club_name),'[^a-z0-9]','','g')=check_name and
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
 insert into public.portal_facility_revisions(facility_uid,actor_id,facility_type,ownership_type,affiliation_status,national_union,nation,country,operating_status,verified_at,evidence)
 values(new_uid,actor,ty,ow,af,un,na,co,op,case when verify then now() end,ev);
 return jsonb_build_object('status','saved','uid',new_uid);
end $$;
revoke all on function public.portal_save_facility(uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.portal_save_facility(uuid,text,uuid,jsonb) to service_role;

-- Requested addition: the separate former golf centre, not Aboyne Golf Club.
-- Evidence: owner retirement closure, planning report, address from original mailing record and golf directories.
with facility as (
 insert into public.portal_club_directory(uid,club_name,nation,postcode,address,operating_status,website,snapshot_sha256)
 select uid,'Aboyne Loch Golf Centre','Scotland','AB34 5BR','The Lodge on the Loch | Aboyne Loch Golf Centre | Aboyne | Aberdeenshire','Closed','https://www.thelodgeontheloch.com/',encode(sha256(convert_to(uid||':Aboyne Loch Golf Centre:AB34 5BR','UTF8')),'hex')
 from (select 'GOLF-ADD-'||nextval('public.portal_facility_uid_seq'::regclass)::text uid) generated
 returning uid
)
insert into public.portal_facility_revisions(facility_uid,facility_type,ownership_type,affiliation_status,national_union,nation,country,operating_status,verified_at,evidence)
select uid,'Golf centre','Unknown','Unaffiliated',null,'Scotland','United Kingdom','Closed',now(),
'Administrator requested separate unaffiliated facility (affiliation supplied by user, not independently verified). Owner retirement closure: https://www.thelodgeontheloch.com/ ; council report APP/2024/1499 confirms separate golf course and planned closure: https://aberdeenshire.moderngov.co.uk/documents/s29221/APP20241499%20-%20The%20Lodge%20On%20The%20Loch%20Aboyne%20Loch%20Golf%20Centre%20Aboyne.pdf ; address: https://golftoday.co.uk/course/aboyne-loch-golf-centre/'
from facility;

insert into public.portal_legacy_reconciliation(legacy_subscription_id,revised_club_uid,revised_match_status,match_evidence,rule_version,source_snapshot_sha256,web_evidence_url)
select v.id,d.uid,'Web-supported match','Exact separate facility name and original postcode; council confirms separate operation. Closed facility: retain original record but exclude print from future dispatch.',
'2026-12-27-aboyne-loch','30b5af0b62342cb7c76d904f2df404c2510a668f1ac35ce875343edce4616829','https://golftoday.co.uk/course/aboyne-loch-golf-centre/'
from public.portal_original_subscriber_list v join public.portal_facilities d on d.club_name=v.club_name and d.postcode=v.postcode
where v.club_name='Aboyne Loch Golf Centre' and v.postcode='AB34 5BR' and not v.club_matched and v.manual_revision_id is null and d.record_source='Administrator added'
on conflict (legacy_subscription_id) do update set revised_club_uid=excluded.revised_club_uid,revised_match_status=excluded.revised_match_status,match_evidence=excluded.match_evidence,rule_version=excluded.rule_version,reviewed_at=now(),web_evidence_url=excluded.web_evidence_url
where portal_legacy_reconciliation.revised_club_uid is null;

create or replace view public.portal_club_directory_countries with (security_invoker=true) as
select d.uid,d.club_name,d.nation,d.postcode,d.address,d.operating_status,d.website,d.snapshot_sha256,f.country,f.circulation_region,f.source_union_nation
from public.portal_club_directory d join public.portal_facilities f on f.uid=d.uid;

-- Original print records are immutable historical records. The dispatch view is
-- the operational source for printer export; never export the legacy table itself.
create view public.portal_legacy_print_delivery_status with (security_invoker=true) as
select v.id,v.magazine,v.recipient_name,v.address,v.postcode,v.suggested_club_uid as club_uid,
 case when f.operating_status='Closed' then 'Suppressed — closed facility' else 'Existing print delivery' end as print_delivery_status
from public.portal_original_subscriber_list v left join public.portal_facilities f on f.uid=v.suggested_club_uid
where v.medium='print';
create view public.portal_print_mailing_candidates with (security_invoker=true) as
select id as delivery_id,magazine,recipient_name,address,postcode,club_uid,'original'::text as source
from public.portal_legacy_print_delivery_status where print_delivery_status='Existing print delivery'
union all
select r.id,r.magazine,r.recipient_name,r.mailing_address,r.postcode,r.club_uid,'approved'::text
from public.portal_print_requests r left join public.portal_facilities f on f.uid=r.club_uid
where r.state='approved' and r.legacy_subscription_id is null and f.operating_status is distinct from 'Closed';
revoke all on public.portal_legacy_print_delivery_status,public.portal_print_mailing_candidates from public,anon,authenticated,service_role;
grant select on public.portal_legacy_print_delivery_status,public.portal_print_mailing_candidates to service_role;

create or replace view public.portal_club_print_coverage with (security_invoker=true) as
with legacy as (
 select club_uid uid,magazine,count(*) as n from public.portal_legacy_print_delivery_status where club_uid is not null group by 1,2
), guesses as (
 select c.club_uid uid,v.magazine,count(distinct v.id) n from public.portal_club_match_candidates c join public.portal_original_subscriber_list v on v.id=c.legacy_subscription_id where v.medium='print' and not v.club_matched group by 1,2
), allocated as (
 select club_uid uid,magazine,count(*) n from public.portal_print_requests where state='approved' and legacy_subscription_id is null and club_uid is not null group by 1,2
)
select d.uid,d.club_name,d.postcode,d.nation,m.magazine,
 coalesce(l.n,0) as original_print_records,coalesce(a.n,0) as additional_approved_print,coalesce(g.n,0) as unresolved_candidate_records,
 case when d.operating_status='Closed' then 0::bigint else coalesce(l.n,0)+coalesce(a.n,0) end as allocated_print_copies,
 (d.record_source='National union import' and d.operating_status is distinct from 'Closed' and coalesce(l.n,0)=0 and coalesce(a.n,0)=0 and coalesce(g.n,0)=0 and exists(select 1 from public.portal_circulation_baselines b where b.magazine=m.magazine and b.medium='print' and b.completed_at is not null)) as vacancy_available,
 (d.operating_status='Closed') as print_suppressed,
 case when d.operating_status='Closed' then coalesce(l.n,0) else 0::bigint end as suppressed_original_print
from public.portal_facilities d cross join (values ('tgb'::text),('gk'::text)) m(magazine)
left join legacy l on l.uid=d.uid and l.magazine=m.magazine
left join guesses g on g.uid=d.uid and g.magazine=m.magazine
left join allocated a on a.uid=d.uid and a.magazine=m.magazine;
create or replace view public.portal_club_print_summary with (security_invoker=true) as
select uid,club_name,postcode,nation,
 max(original_print_records) filter(where magazine='tgb') as tgb_original,
 max(additional_approved_print) filter(where magazine='tgb') as tgb_additional,
 max(allocated_print_copies) filter(where magazine='tgb') as tgb_copies,
 max(unresolved_candidate_records) filter(where magazine='tgb') as tgb_candidates,
 bool_or(vacancy_available) filter(where magazine='tgb') as tgb_vacant,
 max(original_print_records) filter(where magazine='gk') as gk_original,
 max(additional_approved_print) filter(where magazine='gk') as gk_additional,
 max(allocated_print_copies) filter(where magazine='gk') as gk_copies,
 max(unresolved_candidate_records) filter(where magazine='gk') as gk_candidates,
 bool_or(vacancy_available) filter(where magazine='gk') as gk_vacant,
 bool_or(allocated_print_copies>1) as has_multiple,
 bool_or(vacancy_available) as has_vacancy,
 bool_or(allocated_print_copies=0 and unresolved_candidate_records>0) as has_unresolved,
 bool_or(print_suppressed) as print_suppressed,
 max(suppressed_original_print) filter(where magazine='tgb') as tgb_suppressed,
 max(suppressed_original_print) filter(where magazine='gk') as gk_suppressed
from public.portal_club_print_coverage group by uid,club_name,postcode,nation;

-- Closed facilities may not be approved for print even when the original
-- subscriber record is claimed. Digital registration remains unaffected.
create function public.portal_print_facility_closed(club text,legacy uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.portal_facilities f where f.operating_status='Closed'
 and (f.uid=club or f.uid=(select suggested_club_uid from public.portal_original_subscriber_list where id=legacy)))
$$;
revoke all on function public.portal_print_facility_closed(text,uuid) from public,anon,authenticated;
grant execute on function public.portal_print_facility_closed(text,uuid) to service_role;
create or replace function public.portal_request_print(actor uuid,target_magazine text,target_club text,existing_record uuid,delivery_name text,delivery_address text,delivery_postcode text)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.portal_print_requests%rowtype; basis text; why text;
begin
 if target_magazine is null or target_magazine not in ('tgb','gk') or not exists(select 1 from public.portal_profiles where user_id=actor)
 or delivery_name is null or length(btrim(delivery_name)) not between 1 and 200
 or delivery_address is null or length(btrim(delivery_address)) not between 1 and 2000
 or length(delivery_postcode)>32 then return 'invalid';end if;
 if target_club is not null and not exists(select 1 from public.portal_club_directory where uid=target_club) then return 'invalid';end if;
 if existing_record is not null and not exists(select 1 from public.portal_legacy_subscriptions l where l.id=existing_record and l.magazine=target_magazine and l.medium='print') then return 'invalid';end if;
 if public.portal_print_facility_closed(target_club,existing_record) then return 'closed_facility';end if;
 perform pg_advisory_xact_lock(hashtextextended('portal-print-user:'||actor::text||':'||target_magazine,0));
 select * into r from public.portal_print_requests where user_id=actor and magazine=target_magazine;
 if found and r.state='approved' then return 'approved';end if;
 if found and r.state='declined' then return 'declined';end if;
 if target_club is not null then perform pg_advisory_xact_lock(hashtextextended('portal-print:'||target_club||':'||target_magazine,0));end if;
 if existing_record is not null then
  if exists(select 1 from public.portal_verified_legacy_claims c where c.user_id=actor and c.legacy_subscription_id=existing_record) then
   basis:='existing';why:='Verified existing print delivery; no additional copy.';
   select suggested_club_uid into target_club from public.portal_original_subscriber_list where id=existing_record;
  end if;
 elsif target_club is not null and exists(select 1 from public.portal_verified_club_memberships c where c.user_id=actor and c.club_uid=target_club
   and case when target_magazine='tgb' then c.confirmed_no_tgb_print else c.confirmed_no_gk_print end)
  and exists(select 1 from public.portal_club_print_coverage v where v.uid=target_club and v.magazine=target_magazine and v.vacancy_available)
 then basis:='club_vacancy';why:='Verified club membership and no-copy confirmation; no existing print delivery or unresolved candidate.';
 end if;
 insert into public.portal_print_requests(user_id,magazine,club_uid,legacy_subscription_id,recipient_name,mailing_address,postcode,state,approval_basis,decision_reason,decided_at)
 values(actor,target_magazine,target_club,existing_record,btrim(delivery_name),btrim(delivery_address),nullif(btrim(delivery_postcode),''),
  case when basis is null then 'pending' else 'approved' end,basis,why,case when basis is not null then now() end)
 on conflict(user_id,magazine) do update set club_uid=excluded.club_uid,legacy_subscription_id=excluded.legacy_subscription_id,
 recipient_name=excluded.recipient_name,mailing_address=excluded.mailing_address,postcode=excluded.postcode,state=excluded.state,approval_basis=excluded.approval_basis,
 decision_reason=excluded.decision_reason,decided_at=excluded.decided_at,decided_by=null,requested_at=now();
 if basis is null then return 'pending';end if;
 insert into public.portal_subscriptions(user_id,magazine,medium,status,legacy_subscription_id)
 values(actor,target_magazine,'print','active',existing_record)
 on conflict(user_id,magazine,medium) do update set status='active',legacy_subscription_id=excluded.legacy_subscription_id;
 return 'approved';
end $$;



create or replace function public.portal_admin_decide_print(actor uuid,request_id uuid,approve boolean,reason text)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.portal_print_requests%rowtype; basis text;
begin
 if not public.portal_is_admin(actor) then return 'forbidden';end if;
 if approve is null or reason is null or length(btrim(reason)) not between 1 and 500 then return 'invalid';end if;
 select * into r from public.portal_print_requests where id=request_id;
 if not found then return 'not_found';end if;
 perform pg_advisory_xact_lock(hashtextextended('portal-print-user:'||r.user_id::text||':'||r.magazine,0));
 select * into r from public.portal_print_requests where id=request_id;
 if r.state<>'pending' then return 'conflict';end if;
 if r.club_uid is not null then perform pg_advisory_xact_lock(hashtextextended('portal-print:'||r.club_uid||':'||r.magazine,0));end if;
 if approve then
  if public.portal_print_facility_closed(r.club_uid,r.legacy_subscription_id) then return 'closed_facility';end if;
  if r.legacy_subscription_id is not null then
   if not exists(select 1 from public.portal_verified_legacy_claims c where c.user_id=r.user_id and c.legacy_subscription_id=r.legacy_subscription_id) then return 'unverified_claim';end if;
   basis:='existing';
  else basis:='admin_exception';end if;
  update public.portal_print_requests set state='approved',approval_basis=basis,decision_reason=btrim(reason),decided_by=actor,decided_at=now() where id=request_id;
  insert into public.portal_subscriptions(user_id,magazine,medium,status,legacy_subscription_id)
   values(r.user_id,r.magazine,'print','active',r.legacy_subscription_id)
   on conflict(user_id,magazine,medium) do update set status='active',legacy_subscription_id=excluded.legacy_subscription_id;
 else
  update public.portal_print_requests set state='declined',decision_reason=btrim(reason),decided_by=actor,decided_at=now() where id=request_id;
 end if;
 return 'saved';
end $$;

create or replace function public.portal_guard_active_print()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.medium='print' and new.status='active' and public.portal_print_facility_closed(
 (select club_uid from public.portal_print_requests where user_id=new.user_id and magazine=new.magazine),new.legacy_subscription_id
 ) then raise exception using errcode='23514',message='Closed facility: digital only';end if;
 if new.medium='print' and new.status='active' and not exists(
  select 1 from public.portal_print_requests r
  where r.user_id=new.user_id and r.magazine=new.magazine and r.state='approved'
   and r.legacy_subscription_id is not distinct from new.legacy_subscription_id
   and (r.approval_basis<>'existing' or exists(
     select 1 from public.portal_verified_legacy_claims c where c.user_id=new.user_id and c.legacy_subscription_id=new.legacy_subscription_id
   ))
 ) then raise exception using errcode='23514',message='Active print requires a verified existing claim or approved free print entitlement';end if;
 return new;
end $$;

create or replace view public.portal_circulation_classification with (security_invoker=true) as
with original as (
 select v.*, l.source_sheet,
 case when l.postcode ~* '^JE[0-9]' then 'Jersey' when l.postcode ~* '^GY[0-9]' then 'Guernsey' when l.postcode ~* '^IM[0-9]' then 'Isle of Man'
 when lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) in ('ireland','eire','republic of ireland') then 'Republic of Ireland'
 when l.source_sheet like '%overseas' then case lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) when 'usa' then 'United States' when '' then null else initcap(trim(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end)) end
 when l.source_sheet like '% UK' and (l.postcode ~* '^[A-Z]{1,2}[0-9][A-Z0-9]?[ ]*[0-9][A-Z]{2}$' or lower(l.source_fields->>'K')='united kingdom') then 'United Kingdom' end as original_mailing_country,
 coalesce(v.club_name,'') ~* '\mgolf[ -]+(club|cub|course|links|centre|resort|complex|& country club)\M' as club_like,
 (coalesce(v.club_name,'')||' '||coalesce(l.source_fields->>'C','')||' '||coalesce(l.source_fields->>'D','')) as org_text,
 d.country as club_country,f.operating_status as facility_status
 from public.portal_original_subscriber_list v join public.portal_legacy_subscriptions l on l.id=v.id
 left join public.portal_club_directory_countries d on d.uid=v.suggested_club_uid
 left join public.portal_facilities f on f.uid=v.suggested_club_uid
 )
select id,magazine,medium,club_country,original_mailing_country,source_sheet,suggested_club_uid,
 case when facility_status='Closed' then 'Closed facility — digital only'
 when club_country in ('United Kingdom','Jersey','Guernsey','Isle of Man') then 'UK, CI & IOM club linked'
 when club_country='Republic of Ireland' then 'Republic of Ireland club linked'
 when club_country is not null then 'Overseas club linked'
 when manual_revision_id is not null then 'Unclassified'
 when club_like and original_mailing_country in ('United Kingdom','Jersey','Guernsey','Isle of Man') then 'UK, CI & IOM club — link needed'
 when club_like and original_mailing_country='Republic of Ireland' then 'Republic of Ireland club — link needed'
 when club_like and original_mailing_country is not null then 'Overseas club — review'
 when club_match_status in ('No club identified','Outside master geography') and not club_like and (org_text ~* '\m(ltd|limited|gmbh|inc|plc|llp|ag|llc)\M' or org_text ~* 'Tru[- ]Turf') and org_text !~* '\mgolf[ -]+(club|course|links|centre|resort|complex)\M' then 'Other organisation — review'
 else 'Unclassified' end as classification
from original;


create or replace view public.portal_classified_subscribers with (security_invoker=true) as
select v.id,v.recipient_name,v.display_club_name,v.club_name,v.job_title,v.postcode,v.magazine,v.medium,v.club_match_status,c.classification,c.original_mailing_country,c.club_country,c.suggested_club_uid,
 f.affiliation_status as facility_affiliation,p.print_delivery_status
from public.portal_original_subscriber_list v join public.portal_circulation_classification c on c.id=v.id
left join public.portal_facilities f on f.uid=v.suggested_club_uid
left join public.portal_legacy_print_delivery_status p on p.id=v.id;
commit;
