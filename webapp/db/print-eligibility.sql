-- Print entitlement enforcement. Original subscriptions are grandfathered; new
-- free copies require an approved claim, verified first club copy, or admin
-- exception. No legacy mailing record is cancelled or altered.
begin;
create table public.portal_verified_club_memberships (
 user_id uuid not null references public.portal_profiles(user_id) on delete restrict,
 club_uid text not null references public.portal_club_directory(uid),
 verified_by uuid not null references auth.users(id) on delete restrict,
 verified_at timestamptz not null default now(),
 verification_reason text not null check(length(verification_reason) between 1 and 500),
 primary key(user_id,club_uid)
);
create table public.portal_verified_legacy_claims (
 legacy_subscription_id uuid primary key references public.portal_legacy_subscriptions(id) on delete restrict,
 user_id uuid not null references public.portal_profiles(user_id) on delete restrict,
 verified_by uuid not null references auth.users(id) on delete restrict,
 verified_at timestamptz not null default now(),
 verification_reason text not null check(length(verification_reason) between 1 and 500)
);
create table public.portal_print_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.portal_profiles(user_id) on delete restrict,
 magazine text not null check(magazine in ('tgb','gk')),
 club_uid text references public.portal_club_directory(uid),
 legacy_subscription_id uuid references public.portal_legacy_subscriptions(id) on delete restrict,
 recipient_name text not null check(length(btrim(recipient_name)) between 1 and 200),
 mailing_address text not null check(length(btrim(mailing_address)) between 1 and 2000),
 postcode text check(length(postcode)<=32),
 state text not null default 'pending' check(state in ('pending','approved','declined')),
 approval_basis text check(approval_basis in ('existing','club_vacancy','admin_exception')),
 decision_reason text check(length(decision_reason)<=500),
 decided_by uuid references auth.users(id) on delete restrict,
 requested_at timestamptz not null default now(),
 decided_at timestamptz,
 unique(user_id,magazine),
 check((state='approved' and approval_basis is not null and decided_at is not null and decision_reason is not null)
    or (state<>'approved' and approval_basis is null)),
 check(approval_basis is distinct from 'existing' or legacy_subscription_id is not null),
 check(approval_basis is distinct from 'club_vacancy' or (legacy_subscription_id is null and club_uid is not null)),
 check(approval_basis is distinct from 'admin_exception' or (legacy_subscription_id is null and decided_by is not null)),
 check(state<>'declined' or (decided_by is not null and decided_at is not null and decision_reason is not null))
);
-- A vacancy approval reserves the club/magazine slot even before export.
create unique index portal_one_auto_print_per_club_magazine on public.portal_print_requests(club_uid,magazine)
 where state='approved' and approval_basis='club_vacancy';
create index portal_print_coverage_idx on public.portal_print_requests(club_uid,magazine,state);
create index portal_print_claim_user_idx on public.portal_verified_legacy_claims(user_id);
do $$ declare t text;begin
 foreach t in array array['portal_verified_club_memberships','portal_verified_legacy_claims','portal_print_requests'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on public.%I to service_role',t);
 end loop;
end $$;
grant update on public.portal_print_requests to service_role;

-- Counts every original print record, not just registered accounts.
-- Unresolved candidates are a reason for review, not a definitive delivery.
create view public.portal_club_print_coverage with (security_invoker=true) as
 with legacy as (
  select suggested_club_uid uid,magazine,count(*) as n from public.portal_original_subscriber_list
  where medium='print' and suggested_club_uid is not null group by 1,2
 ), guesses as (
  select c.club_uid uid,v.magazine,count(distinct v.id) as n from public.portal_club_match_candidates c
  join public.portal_original_subscriber_list v on v.id=c.legacy_subscription_id
  where v.medium='print' and not v.club_matched group by 1,2
 ), allocated as (
  select club_uid uid,magazine,count(*) as n from public.portal_print_requests
  where state='approved' and legacy_subscription_id is null and club_uid is not null group by 1,2
 )
 select d.uid,d.club_name,d.postcode,d.nation,m.magazine,
 coalesce(l.n,0) as original_print_records,coalesce(a.n,0) as additional_approved_print,
 coalesce(g.n,0) as unresolved_candidate_records,coalesce(l.n,0)+coalesce(a.n,0) as allocated_print_copies,
 (coalesce(l.n,0)=0 and coalesce(a.n,0)=0 and coalesce(g.n,0)=0 and exists(
  select 1 from public.portal_circulation_baselines b where b.magazine=m.magazine and b.medium='print' and b.completed_at is not null
 )) as vacancy_available
 from public.portal_club_directory d cross join (values ('tgb'::text),('gk'::text)) m(magazine)
 left join legacy l on l.uid=d.uid and l.magazine=m.magazine
 left join guesses g on g.uid=d.uid and g.magazine=m.magazine
 left join allocated a on a.uid=d.uid and a.magazine=m.magazine;
revoke all on public.portal_club_print_coverage from public,anon,authenticated,service_role;
grant select on public.portal_club_print_coverage to service_role;

-- All active print subscriptions require an approved request. A verified claim
-- attaches the original delivery, whereas a vacancy/exception has no legacy ID.
create function public.portal_guard_active_print()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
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
create trigger portal_enforce_print_approval before insert or update on public.portal_subscriptions for each row execute function public.portal_guard_active_print();
revoke all on function public.portal_guard_active_print() from public,anon,authenticated;

-- Used by a verified server-side registration flow, not exposed to browsers.
-- A request may be retried after a claim or club membership is verified.
create function public.portal_request_print(actor uuid,target_magazine text,target_club text,existing_record uuid,delivery_name text,delivery_address text,delivery_postcode text)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.portal_print_requests%rowtype; basis text; why text;
begin
 if target_magazine is null or target_magazine not in ('tgb','gk') or not exists(select 1 from public.portal_profiles where user_id=actor)
 or delivery_name is null or length(btrim(delivery_name)) not between 1 and 200
 or delivery_address is null or length(btrim(delivery_address)) not between 1 and 2000
 or length(delivery_postcode)>32 then return 'invalid';end if;
 if target_club is not null and not exists(select 1 from public.portal_club_directory where uid=target_club) then return 'invalid';end if;
 if existing_record is not null and not exists(select 1 from public.portal_legacy_subscriptions l where l.id=existing_record and l.magazine=target_magazine and l.medium='print') then return 'invalid';end if;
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
 elsif target_club is not null and exists(select 1 from public.portal_verified_club_memberships c where c.user_id=actor and c.club_uid=target_club)
  and exists(select 1 from public.portal_club_print_coverage v where v.uid=target_club and v.magazine=target_magazine and v.vacancy_available)
 then basis:='club_vacancy';why:='Verified club membership; no existing print delivery or unresolved candidate.';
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

create function public.portal_admin_decide_print(actor uuid,request_id uuid,approve boolean,reason text)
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
revoke all on function public.portal_request_print(uuid,text,text,uuid,text,text,text),public.portal_admin_decide_print(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.portal_request_print(uuid,text,text,uuid,text,text,text),public.portal_admin_decide_print(uuid,uuid,boolean,text) to service_role;
create or replace function public.portal_apply_club_match(actor uuid, targets jsonb, target_uid text, edit_reason text)
returns text language plpgsql security invoker set search_path='' as $$
declare t record; v public.portal_original_subscriber_list%rowtype; n integer;
begin
 if not public.portal_is_admin(actor) then return 'forbidden';end if;
 if jsonb_typeof(targets) is distinct from 'array' or edit_reason is null or length(btrim(edit_reason)) not between 1 and 500 then return 'invalid';end if;
 n:=jsonb_array_length(targets);
 if n<1 or n>100 or (select count(distinct x.id) from jsonb_to_recordset(targets) as x(id uuid,expected_revision uuid))<>n then return 'invalid';end if;
 if target_uid is not null and not exists(select 1 from public.portal_club_directory d where d.uid=target_uid) then return 'invalid';end if;
 -- Share the vacancy-approval locks. A concurrent manual link must not
 -- silently race the first-copy eligibility decision.
 if target_uid is not null then
  perform pg_advisory_xact_lock(hashtextextended('portal-print:'||target_uid||':gk',0));
  perform pg_advisory_xact_lock(hashtextextended('portal-print:'||target_uid||':tgb',0));
 end if;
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

commit;
