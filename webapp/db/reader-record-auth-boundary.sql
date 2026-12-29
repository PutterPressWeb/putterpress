-- Independent ownership boundary for self-service reader edits.
-- This is deliberately additive: the admin editing RPC remains unchanged.
begin;
create or replace function public.portal_save_own_record_edit(
  actor uuid, record_id uuid, expected_revision uuid, details jsonb
) returns text
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  -- Do not let an admin role bypass the reader-only ownership requirement.
  -- Hold the subscription row locked until the edit completes.
  perform 1
  from public.portal_subscriptions s
  where s.user_id = actor
    and s.legacy_subscription_id = record_id
    and s.status = 'active'
  for share;
  if not found then return 'forbidden'; end if;

  if jsonb_typeof(details) is distinct from 'object' then return 'invalid'; end if;
  if exists (
    select 1 from jsonb_object_keys(details) k
    where k not in ('recipient_name','job_title','address','postcode')
  ) then return 'invalid'; end if;

  return public.portal_save_record_edit(
    actor, record_id, expected_revision, details, 'Reader updated own delivery details'
  );
end
$function$;
revoke all on function public.portal_save_own_record_edit(uuid,uuid,uuid,jsonb)
  from public, anon, authenticated;
grant execute on function public.portal_save_own_record_edit(uuid,uuid,uuid,jsonb)
  to service_role;
commit;
