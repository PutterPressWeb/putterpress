-- Research evidence can establish a provisional professional affiliation while
-- leaving the actual postal destination and source mailing cells unchanged.
begin;
alter table public.portal_legacy_reconciliation add column web_evidence_url text check (web_evidence_url is null or web_evidence_url ~ '^https://');
alter table public.portal_legacy_reconciliation drop constraint portal_legacy_reconciliation_revised_match_status_check;
alter table public.portal_legacy_reconciliation add constraint portal_legacy_reconciliation_revised_match_status_check check (revised_match_status in ('Exact match','Web-supported match'));
alter table public.portal_legacy_reconciliation drop constraint portal_legacy_reconciliation_role_source_field_check;
alter table public.portal_legacy_reconciliation add constraint portal_legacy_reconciliation_role_source_field_check check (
 role_source_field ~ '^[B-K]$' or (role_source_field='WEB' and revised_match_status='Web-supported match' and web_evidence_url is not null)
);
alter table public.portal_legacy_reconciliation add constraint portal_reconciliation_web_evidence_check check (
 revised_match_status is distinct from 'Web-supported match' or web_evidence_url is not null
);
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
   case when nullif(btrim(x.club_name),'') is null or nullif(btrim(x.postcode),'') is null then l.id::text else '' end)::text) as matching_group_key,
 d.club_name as linked_club_name,coalesce(d.club_name,x.club_name) as display_club_name,d.postcode as linked_club_postcode,r.web_evidence_url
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
 ) x
 left join public.portal_club_directory d on d.uid=x.club_uid;


commit;
