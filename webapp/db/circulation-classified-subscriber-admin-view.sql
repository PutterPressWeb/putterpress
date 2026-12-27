begin;
create view public.portal_classified_subscribers with (security_invoker=true) as
select v.id,v.recipient_name,v.display_club_name,v.club_name,v.job_title,v.postcode,v.magazine,v.medium,v.club_match_status,c.classification,c.original_mailing_country,c.club_country,c.suggested_club_uid
from public.portal_original_subscriber_list v join public.portal_circulation_classification c on c.id=v.id;
revoke all on public.portal_classified_subscribers from public,anon,authenticated,service_role;
grant select on public.portal_classified_subscribers to service_role;
commit;
