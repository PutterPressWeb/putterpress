-- Derived, read-only list for the administrator UI. The mailing snapshot is
-- not modified. Service role access only; the underlying tables retain RLS.
begin;
create view public.portal_original_subscriber_list with (security_invoker=true) as
 select l.id,l.recipient_name,l.email,l.club_name,l.job_title,l.address,l.postcode,
  l.magazine,l.medium,l.imported_at,l.suggested_club_uid,l.club_match_status,
  nullif(btrim(l.email),'') is not null as has_email,
  exists(select 1 from public.portal_subscriptions s where s.legacy_subscription_id=l.id) as is_registered,
  coalesce(nullif(btrim(l.job_title),''),'Not specified') as filter_job_title,
  coalesce(nullif(btrim(l.club_match_status),''),'Not specified') as filter_club_match,
  nullif(btrim(l.suggested_club_uid),'') is not null as club_matched
 from public.portal_legacy_subscriptions l;
revoke all on public.portal_original_subscriber_list from public,anon,authenticated,service_role;
grant select on public.portal_original_subscriber_list to service_role;

create function public.portal_original_filter_options(actor uuid)
returns jsonb language plpgsql stable security invoker set search_path=''
as $$
begin
 if not public.portal_is_admin(actor) then return null; end if;
 return jsonb_build_object(
  'jobs',coalesce((select jsonb_agg(v order by v) from (select distinct filter_job_title as v from public.portal_original_subscriber_list) q),'[]'::jsonb),
  'matches',coalesce((select jsonb_agg(v order by v) from (select distinct filter_club_match as v from public.portal_original_subscriber_list) q),'[]'::jsonb)
 );
end $$;
revoke all on function public.portal_original_filter_options(uuid) from public,anon,authenticated;
grant execute on function public.portal_original_filter_options(uuid) to service_role;
commit;
