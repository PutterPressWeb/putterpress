-- Reader self-service: separate identities and auditable requests; never edit source snapshots.
create table public.portal_course_operations (
 id text primary key,
 name text not null,
 postcode text,
 facility_uid text references public.portal_club_directory(uid),
 verification_status text not null default 'provisional' check (verification_status in ('provisional','verified')),
 created_at timestamptz not null default now()
);
insert into public.portal_course_operations(id,name,postcode,facility_uid)
select 'course:'||f.uid,f.club_name,f.postcode,f.uid
from public.portal_facilities f where exists (
 select 1 from public.portal_original_subscriber_list s
 where s.magazine='gk' and s.club_matched and s.suggested_club_uid=f.uid
);
create index portal_course_operation_facility on public.portal_course_operations(facility_uid);
create table public.portal_reader_affiliations (
 user_id uuid not null references public.portal_profiles(user_id),
 magazine text not null check(magazine in ('tgb','gk')),
 club_uid text references public.portal_club_directory_original_snapshot(uid),
 course_id text references public.portal_course_operations(id),
 other_name text check(length(other_name)<=200),
 other_postcode text check(length(other_postcode)<=32),
 affiliation_kind text not null check(affiliation_kind in ('directory','missing','independent')),
 updated_at timestamptz not null default now(),
 primary key(user_id,magazine),
 check((affiliation_kind='directory' and ((magazine='tgb' and club_uid is not null and course_id is null) or (magazine='gk' and course_id is not null and club_uid is null))) or
 (affiliation_kind in ('missing','independent') and course_id is null and club_uid is null)),
 check(affiliation_kind<>'missing' or length(btrim(other_name))>0)
);
create table public.portal_reader_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.portal_profiles(user_id),
 magazine text not null check(magazine in ('tgb','gk')),
 request_kind text not null check(request_kind in ('claim','new','change','cancel')),
 club_uid text references public.portal_club_directory_original_snapshot(uid),
 course_id text references public.portal_course_operations(id),
 organisation text not null check(length(organisation)<=300),
 recipient_name text not null check(length(btrim(recipient_name)) between 1 and 200),
 job_title text not null check(length(job_title)<=120),
 email text not null check(length(email)<=254),
 mailing_address text not null check(length(mailing_address)<=2000),
 postcode text check(length(postcode)<=32),
 reader_note text check(length(reader_note)<=1000),
 state text not null default 'pending' check(state in ('pending','approved','declined')),
 legacy_subscription_id uuid references public.portal_legacy_subscriptions(id),
 decision_reason text check(length(decision_reason)<=500),
 decided_by uuid references auth.users(id),
 requested_at timestamptz not null default now(),
 decided_at timestamptz,
 check((state='pending' and decided_at is null and decided_by is null) or (state<>'pending' and decided_at is not null and decided_by is not null and length(btrim(decision_reason))>0))
);
create unique index portal_reader_pending_per_title on public.portal_reader_requests(user_id,magazine) where state='pending';
create index portal_reader_request_queue on public.portal_reader_requests(state,requested_at);
create table public.portal_reader_print_suppressions (
 legacy_subscription_id uuid primary key references public.portal_legacy_subscriptions(id),
 request_id uuid not null references public.portal_reader_requests(id),
 suppressed_at timestamptz not null default now()
);
alter table public.portal_print_requests add column course_id text references public.portal_course_operations(id);
do $$ declare t text; begin
 foreach t in array array['portal_course_operations','portal_reader_affiliations','portal_reader_requests','portal_reader_print_suppressions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;
revoke update on public.portal_reader_print_suppressions from service_role;

-- Admin decision is atomic. No claim may replace another user's subscription.
create function public.portal_decide_reader_request(actor uuid,target_id uuid,decision text,legacy_id uuid,reason text,first_copy boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare q public.portal_reader_requests%rowtype; r public.portal_print_requests%rowtype; prev public.portal_subscriptions%rowtype; chosen public.portal_original_subscriber_list%rowtype; facility text; basis text; has_active boolean;
begin
 if not public.portal_is_admin(actor) then return 'forbidden';end if;
 if decision not in ('approve','decline') or reason is null or length(btrim(reason)) not between 1 and 500 then return 'invalid';end if;
 select * into q from public.portal_reader_requests where id=target_id for update;
 if not found or q.state<>'pending' then return 'conflict';end if;
 if decision='decline' then
 update public.portal_reader_requests set state='declined',decision_reason=btrim(reason),decided_by=actor,decided_at=now() where id=q.id;
 return 'saved';end if;
 perform pg_advisory_xact_lock(hashtextextended('portal-print-user:'||q.user_id::text||':'||q.magazine,0));
 select * into prev from public.portal_subscriptions where user_id=q.user_id and magazine=q.magazine and medium='print';
 has_active:=found and prev.status='active';
 select * into r from public.portal_print_requests where user_id=q.user_id and magazine=q.magazine;
 if q.request_kind in ('change','cancel') then
  if not has_active or r.state is distinct from 'approved' then return 'no_active';end if;
  legacy_id:=prev.legacy_subscription_id;
  if q.request_kind='cancel' then
   if legacy_id is not null then
    insert into public.portal_reader_print_suppressions(legacy_subscription_id,request_id) values(legacy_id,q.id) on conflict do nothing;
   end if;
   update public.portal_subscriptions set status='cancelled' where user_id=q.user_id and magazine=q.magazine and medium='print';
  else
   if public.portal_print_facility_closed(r.club_uid,legacy_id) then return 'closed_facility';end if;
   update public.portal_print_requests set recipient_name=q.recipient_name,mailing_address=q.mailing_address,postcode=q.postcode where id=r.id;
  end if;
 else
  if has_active then return 'already_active';end if;
  if q.magazine='tgb' then facility:=q.club_uid;else select facility_uid into facility from public.portal_course_operations where id=q.course_id;end if;
  if q.request_kind='claim' then
   if legacy_id is null then return 'select_record';end if;
   perform pg_advisory_xact_lock(hashtextextended('portal-legacy-claim:'||legacy_id::text,0));
   select * into chosen from public.portal_original_subscriber_list where id=legacy_id and magazine=q.magazine and medium='print';
   if not found then return 'invalid_record';end if;
   if public.portal_print_facility_closed(facility,legacy_id) then return 'closed_facility';end if;
   if exists(select 1 from public.portal_reader_print_suppressions where legacy_subscription_id=legacy_id) then return 'suppressed';end if;
   if exists(select 1 from public.portal_verified_legacy_claims where legacy_subscription_id=legacy_id and user_id<>q.user_id)
     or exists(select 1 from public.portal_subscriptions where legacy_subscription_id=legacy_id and user_id<>q.user_id) then return 'already_claimed';end if;
   if q.magazine='tgb' and facility is not null and chosen.club_matched and chosen.suggested_club_uid is distinct from facility then return 'different_club';end if;
   if q.magazine='gk' and facility is not null and chosen.club_matched and chosen.suggested_club_uid is distinct from facility then return 'different_club';end if;
   insert into public.portal_verified_legacy_claims(legacy_subscription_id,user_id,verified_by,verification_reason)
    values(legacy_id,q.user_id,actor,btrim(reason)) on conflict do nothing;
   facility:=coalesce(chosen.suggested_club_uid,facility);
   basis:='existing';
  else
   legacy_id:=null;
   if public.portal_print_facility_closed(facility,null) then return 'closed_facility';end if;
   if facility is not null then perform pg_advisory_xact_lock(hashtextextended('portal-print:'||facility||':'||q.magazine,0));end if;
   if first_copy then
    if q.magazine<>'tgb' or q.club_uid is null or not exists(select 1 from public.portal_club_print_coverage where uid=q.club_uid and magazine='tgb' and vacancy_available) then return 'no_vacancy';end if;
    basis:='club_vacancy';
   else basis:='admin_exception';end if;
  end if;
  insert into public.portal_print_requests(user_id,magazine,club_uid,course_id,legacy_subscription_id,recipient_name,mailing_address,postcode,state,approval_basis,decision_reason,decided_by,decided_at)
   values(q.user_id,q.magazine,facility,q.course_id,legacy_id,q.recipient_name,q.mailing_address,q.postcode,'approved',basis,btrim(reason),actor,now())
   on conflict(user_id,magazine) do update set club_uid=excluded.club_uid,course_id=excluded.course_id,legacy_subscription_id=excluded.legacy_subscription_id,
     recipient_name=excluded.recipient_name,mailing_address=excluded.mailing_address,postcode=excluded.postcode,state='approved',approval_basis=excluded.approval_basis,
     decision_reason=excluded.decision_reason,decided_by=actor,decided_at=now();
  insert into public.portal_subscriptions(user_id,magazine,medium,status,legacy_subscription_id)
   values(q.user_id,q.magazine,'print','active',legacy_id)
   on conflict(user_id,magazine,medium) do update set status='active',legacy_subscription_id=excluded.legacy_subscription_id;
 end if;
 update public.portal_reader_requests set state='approved',legacy_subscription_id=legacy_id,decision_reason=btrim(reason),decided_by=actor,decided_at=now() where id=q.id;
 return 'saved';
end $$;
revoke all on function public.portal_decide_reader_request(uuid,uuid,text,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.portal_decide_reader_request(uuid,uuid,text,uuid,text,boolean) to service_role;

-- Effective printer candidates: approved claims replace, never duplicate, legacy delivery.
-- Keep the source list and its historical addresses unchanged.
create or replace view public.portal_print_mailing_candidates with (security_invoker=true) as
select l.id as delivery_id,l.magazine,coalesce(r.recipient_name,l.recipient_name) as recipient_name,
 coalesce(r.mailing_address,l.address) as address,case when r.id is not null then r.postcode else l.postcode end as postcode,l.club_uid,'original'::text as source
from public.portal_legacy_print_delivery_status l
left join public.portal_print_requests r on r.legacy_subscription_id=l.id and r.state='approved'
 and exists(select 1 from public.portal_subscriptions s where s.user_id=r.user_id and s.magazine=r.magazine and s.medium='print' and s.status='active' and s.legacy_subscription_id=l.id)
where l.print_delivery_status='Existing print delivery'
 and not exists(select 1 from public.portal_reader_print_suppressions x where x.legacy_subscription_id=l.id)
union all
select r.id,r.magazine,r.recipient_name,r.mailing_address,r.postcode,r.club_uid,'approved'::text
from public.portal_print_requests r left join public.portal_facilities f on f.uid=r.club_uid
where r.state='approved' and r.legacy_subscription_id is null and f.operating_status is distinct from 'Closed'
 and exists(select 1 from public.portal_subscriptions s where s.user_id=r.user_id and s.magazine=r.magazine and s.medium='print' and s.status='active');
