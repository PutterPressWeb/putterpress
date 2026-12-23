-- Unmatched residential recipients are not exhaustive evidence of absence.
-- The future club verification flow must also confirm no print delivery for
-- the specific title before a vacancy can be approved automatically.
begin;
alter table public.portal_verified_club_memberships
 add column confirmed_no_tgb_print boolean not null default false,
 add column confirmed_no_gk_print boolean not null default false;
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


create view public.portal_club_print_summary with (security_invoker=true) as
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
 bool_or(allocated_print_copies=0 and unresolved_candidate_records>0) as has_unresolved
 from public.portal_club_print_coverage group by uid,club_name,postcode,nation;
revoke all on public.portal_club_print_summary from public,anon,authenticated,service_role;
grant select on public.portal_club_print_summary to service_role;
commit;
