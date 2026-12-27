begin;
-- An evidence-based overlay; do not alter original circulation or master snapshots.
alter table public.portal_legacy_reconciliation drop constraint portal_legacy_reconciliation_revised_match_status_check;
alter table public.portal_legacy_reconciliation add constraint portal_legacy_reconciliation_revised_match_status_check check (revised_match_status in ('Exact match','Strong match','Web-supported match'));
with src as materialized (
 select v.id,v.club_name,v.postcode,v.magazine,v.club_match_status,l.source_sheet,l.source_fields,
 regexp_replace(lower(v.club_name),'[^a-z0-9]','','g') as nk,regexp_replace(upper(coalesce(v.postcode,'')),'[^A-Z0-9]','','g') as pk,
 case when lower(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,'')) in ('ireland','eire') then 'Republic of Ireland'
 when l.source_sheet like '% UK' and coalesce(v.postcode,'') !~* '^(JE|GY|IM)[0-9]' then 'United Kingdom' end as country
 from portal_original_subscriber_list v join portal_legacy_subscriptions l on l.id=v.id where not v.club_matched and v.manual_revision_id is null and v.club_name is not null
 ), dir as materialized (
 select uid,club_name,postcode,address,nation,regexp_replace(lower(club_name),'[^a-z0-9]','','g') nk,regexp_replace(upper(coalesce(postcode,'')),'[^A-Z0-9]','','g') pk,
 regexp_replace(lower(address),'[^a-z0-9]','','g') ak,case when nation='Republic of Ireland' then nation else 'United Kingdom' end country
 from portal_club_directory
 ), hits as (
 select s.*,d.uid,d.club_name master,d.postcode master_postcode,d.address master_address,d.nation,d.pk dpk, 
 count(*) over(partition by s.id) name_matches,
 count(*) filter(where s.pk<>'' and s.pk=d.pk) over(partition by s.id) postcode_matches,
 (select count(distinct regexp_replace(lower(x.value),'[^a-z0-9]','','g')) from jsonb_each_text(s.source_fields) x where x.key in ('C','D','E','F','G','H') and x.value is not null and length(regexp_replace(lower(x.value),'[^a-z0-9]','','g'))>=4 and regexp_replace(lower(x.value),'[^a-z0-9]','','g')<>s.nk and strpos(d.ak,regexp_replace(lower(x.value),'[^a-z0-9]','','g'))>0) as shared_cells
 from src s join dir d on s.nk=d.nk and s.country=d.country where length(s.nk)>6
 ), eligible as (
 select *,case when pk<>'' and pk=dpk and postcode_matches=1 then 'Exact match' when pk='' and country='Republic of Ireland' and name_matches=1 and shared_cells>=2 then 'Strong match' end as new_status
 from hits
 )
insert into public.portal_legacy_reconciliation (legacy_subscription_id,revised_club_uid,revised_match_status,match_evidence,rule_version,source_snapshot_sha256)
select id,uid,new_status,case when new_status='Exact match' then 'Unique complete club name (normalised punctuation and spaces) and exact postcode; country agrees.' else 'Unique complete club name in Republic of Ireland; at least two original address cells agree with directory; no source Eircode supplied. Mailing address unchanged.' end,'2026-12-27-country-address-v1','30b5af0b62342cb7c76d904f2df404c2510a668f1ac35ce875343edce4616829'
from eligible where new_status is not null
on conflict (legacy_subscription_id) do update set revised_club_uid=excluded.revised_club_uid,revised_match_status=excluded.revised_match_status,match_evidence=excluded.match_evidence,rule_version=excluded.rule_version,reviewed_at=now()
where portal_legacy_reconciliation.revised_club_uid is null;
-- Country is derived, so the master directory remains exactly as imported.
create view public.portal_club_directory_countries with (security_invoker=true) as
select d.*,case when d.nation='Republic of Ireland' then 'Republic of Ireland' when d.nation in ('England','Scotland','Wales','Northern Ireland') then 'United Kingdom' end as country from public.portal_club_directory d;
-- Classification is a review aid, not verified current affiliation or entitlement.
create view public.portal_circulation_classification with (security_invoker=true) as
with original as (
 select v.*, l.source_sheet,
 case when l.postcode ~* '^JE[0-9]' then 'Jersey' when l.postcode ~* '^GY[0-9]' then 'Guernsey' when l.postcode ~* '^IM[0-9]' then 'Isle of Man'
 when lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) in ('ireland','eire','republic of ireland') then 'Republic of Ireland'
 when l.source_sheet like '%overseas' then case lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) when 'usa' then 'United States' when '' then null else initcap(trim(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end)) end
 when l.source_sheet like '% UK' and (l.postcode ~* '^[A-Z]{1,2}[0-9][A-Z0-9]?[ ]*[0-9][A-Z]{2}$' or lower(l.source_fields->>'K')='united kingdom') then 'United Kingdom' end as original_mailing_country,
 coalesce(v.club_name,'') ~* '\mgolf[ -]+(club|course|links|centre|resort|complex|& country club)\M' as club_like,
 (coalesce(v.club_name,'')||' '||coalesce(l.source_fields->>'C','')||' '||coalesce(l.source_fields->>'D','')) as org_text,
 d.country as club_country
 from public.portal_original_subscriber_list v join public.portal_legacy_subscriptions l on l.id=v.id
 left join public.portal_club_directory_countries d on d.uid=v.suggested_club_uid
 )
select id,magazine,medium,club_country,original_mailing_country,source_sheet,suggested_club_uid,
 case when club_country='United Kingdom' then 'UK club linked'
 when club_country='Republic of Ireland' then 'Irish club linked'
 when manual_revision_id is not null then 'Unclassified'
 when club_like and original_mailing_country in ('United Kingdom','Republic of Ireland') then 'UK / Irish club — link needed'
 when club_like and original_mailing_country in ('Jersey','Guernsey','Isle of Man') then 'Crown dependency club — review'
 when club_like and original_mailing_country is not null then 'Overseas club — review'
 when club_match_status in ('No club identified','Outside master geography') and not club_like and (org_text ~* '\m(ltd|limited|gmbh|inc|plc|llp|ag|llc)\M' or org_text ~* 'Tru[- ]Turf') and org_text !~* '\mgolf[ -]+(club|course|links|centre|resort|complex)\M' then 'Other organisation — review'
 else 'Unclassified' end as classification
from original;
-- Retain the historical suggestions; hide weak one-word / unrelated-geography guesses in the review interface.
-- The print allocation safety check intentionally continues to use the original candidate table.
create view public.portal_review_club_candidates with (security_invoker=true) as
select c.legacy_subscription_id,c.club_uid,c.candidate_rank,c.evidence
from public.portal_club_match_candidates c
join public.portal_original_subscriber_list v on v.id=c.legacy_subscription_id
join public.portal_club_directory d on d.uid=c.club_uid
where (nullif(regexp_replace(upper(coalesce(v.postcode,'')),'[^A-Z0-9]','','g'),'')=regexp_replace(upper(coalesce(d.postcode,'')),'[^A-Z0-9]','','g'))
or (length(regexp_replace(lower(coalesce(v.club_name,'')),'[^a-z0-9]','','g'))>6 and regexp_replace(lower(coalesce(v.club_name,'')),'[^a-z0-9]','','g')=regexp_replace(lower(d.club_name),'[^a-z0-9]','','g'));
create or replace view public.portal_unmatched_club_candidates with (security_invoker=true) as
select v.matching_group_key as group_key,c.club_uid,min(c.candidate_rank) as candidate_rank,
 (array_agg(c.evidence order by c.candidate_rank,c.legacy_subscription_id))[1] as evidence,count(*) as record_count
from public.portal_original_subscriber_list v join public.portal_review_club_candidates c on c.legacy_subscription_id=v.id
where not v.club_matched group by v.matching_group_key,c.club_uid;
create view public.portal_circulation_classification_summary with (security_invoker=true) as
select classification, count(*) as records, count(*) filter(where magazine='tgb') as tgb, count(*) filter(where magazine='gk') as gk, count(distinct suggested_club_uid) as linked_clubs
from public.portal_circulation_classification group by classification;
revoke all on public.portal_club_directory_countries,public.portal_circulation_classification,public.portal_review_club_candidates,public.portal_circulation_classification_summary from public,anon,authenticated,service_role;
grant select on public.portal_club_directory_countries,public.portal_circulation_classification,public.portal_review_club_candidates,public.portal_circulation_classification_summary to service_role;
commit;
