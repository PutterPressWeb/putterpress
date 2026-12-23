-- 23 Dec 2026 data reconciliation:
-- The source workbook's complete Club coverage sheet contains 2,933 master IDs.
-- Match rule: previously Ambiguous match and Full name + postcode evidence;
-- unique normalized name and full postcode across the complete master snapshot,
-- proposed UID agrees. Normalize case, accents, punctuation, apostrophes,
-- ampersands and a leading "The"; do not drop substantive name words.
-- Role rule: exactly one standalone explicit job title in source columns B-K,
-- with no title already present; normalize Green Keeper to Greenkeeper.
-- 170 matches, 415 titles, 569 overlay rows. No legacy mailing rows changed.
-- Source workbook and per-record corrections are maintained privately in the DB,
-- not in GitHub. This migration creates the schema, not customer data.
-- Preserve the original circulation snapshot and apply derived, auditable
-- directory matches and standalone source job titles in a separate overlay.
-- Apply after portal.sql, legacy-mailing-provenance.sql and original-subscriber-filters.sql.
begin;
create table public.portal_legacy_reconciliation (
  legacy_subscription_id uuid primary key references public.portal_legacy_subscriptions(id) on delete restrict,
  revised_club_uid text,
  revised_match_status text check (revised_match_status = 'Exact match'),
  match_evidence text,
  derived_job_title text,
  role_source_field text check (role_source_field ~ '^[B-K]$'),
  rule_version text not null,
  source_snapshot_sha256 text not null check (source_snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  reviewed_at timestamptz not null default now(),
  check ((revised_club_uid is null and revised_match_status is null and match_evidence is null)
     or (revised_club_uid is not null and revised_match_status is not null and match_evidence is not null)),
  check ((derived_job_title is null and role_source_field is null)
     or (derived_job_title is not null and role_source_field is not null)),
  check (revised_club_uid is not null or derived_job_title is not null)
);
comment on table public.portal_legacy_reconciliation is
  'Derived reconciliation overlay; original subscribers and mailing cells remain untouched. Club matching is not recipient verification.';
alter table public.portal_legacy_reconciliation enable row level security;
revoke all on public.portal_legacy_reconciliation from public,anon,authenticated,service_role;
grant select,insert on public.portal_legacy_reconciliation to service_role;

create or replace view public.portal_original_subscriber_list with (security_invoker=true) as
 select l.id,l.recipient_name,l.email,l.club_name,
  coalesce(nullif(btrim(l.job_title),''),r.derived_job_title) as job_title,
  l.address,l.postcode,l.magazine,l.medium,l.imported_at,
  coalesce(r.revised_club_uid,l.suggested_club_uid) as suggested_club_uid,
  coalesce(r.revised_match_status,l.club_match_status) as club_match_status,
  nullif(btrim(l.email),'') is not null as has_email,
  exists(select 1 from public.portal_subscriptions s where s.legacy_subscription_id=l.id) as is_registered,
  coalesce(nullif(btrim(l.job_title),''),r.derived_job_title,'Not specified') as filter_job_title,
  coalesce(nullif(btrim(r.revised_match_status),''),nullif(btrim(l.club_match_status),''),'Not specified') as filter_club_match,
  nullif(btrim(coalesce(r.revised_club_uid,l.suggested_club_uid)),'') is not null as club_matched,
  l.club_match_status as original_match_status,r.match_evidence,r.role_source_field
 from public.portal_legacy_subscriptions l
 left join public.portal_legacy_reconciliation r on r.legacy_subscription_id=l.id;
revoke all on public.portal_original_subscriber_list from public,anon,authenticated,service_role;
grant select on public.portal_original_subscriber_list to service_role;

create or replace function public.portal_admin_summary(actor uuid)
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
begin
  if not public.portal_is_admin(actor) then return null; end if;
  return jsonb_build_object(
    'registered_users',(select count(*) from public.portal_profiles),
    'circulation',coalesce((
      select jsonb_agg(jsonb_build_object(
        'magazine',b.magazine,'medium',b.medium,
        'original',case when b.completed_at is not null then (select count(*) from public.portal_legacy_subscriptions l where l.magazine=b.magazine and l.medium=b.medium) else null end,
        'registered',(select count(*) from public.portal_subscriptions s where s.magazine=b.magazine and s.medium=b.medium and s.status='active'),
        'matched',(select count(*) from public.portal_subscriptions s where s.magazine=b.magazine and s.medium=b.medium and s.legacy_subscription_id is not null and s.status='active'),
        'loaded_at',b.completed_at
      ) order by b.magazine desc,b.medium desc) from public.portal_circulation_baselines b
    ),'[]'::jsonb),
    'job_titles',coalesce((
      select jsonb_agg(jsonb_build_object('title',title,'count',n) order by n desc,title) from (
        select coalesce(nullif(trim(job_title),''),'Not specified') as title,count(*) as n
        from public.portal_profiles group by 1
      ) q
    ),'[]'::jsonb),
    'original_job_titles',coalesce((
      select jsonb_agg(jsonb_build_object('title',title,'count',n) order by n desc,title) from (
        select coalesce(nullif(trim(job_title),''),'Not specified') as title,count(*) as n
        from public.portal_original_subscriber_list group by 1
      ) q
    ),'[]'::jsonb)
  );
end $$;
revoke all on function public.portal_admin_summary(uuid) from public,anon,authenticated;
grant execute on function public.portal_admin_summary(uuid) to service_role;
commit;
