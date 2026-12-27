begin;
create or replace view public.portal_club_directory_countries with (security_invoker=true) as
select d.*,case when d.postcode ~* '^JE[0-9]' then 'Jersey' when d.postcode ~* '^GY[0-9]' then 'Guernsey' when d.postcode ~* '^IM[0-9]' then 'Isle of Man' when d.nation='Republic of Ireland' then 'Republic of Ireland' when d.nation in ('England','Scotland','Wales','Northern Ireland') then 'United Kingdom' end as country,
 case when d.nation='Republic of Ireland' then 'Republic of Ireland' when d.postcode ~* '^(JE|GY|IM)[0-9]' or d.nation in ('England','Scotland','Wales','Northern Ireland') then 'UK, CI & IOM' end as circulation_region,
 d.nation as source_union_nation from public.portal_club_directory d;
-- Classification is a review aid, not verified current affiliation or entitlement.
create or replace view public.portal_circulation_classification with (security_invoker=true) as
with original as (
 select v.*, l.source_sheet,
 case when l.postcode ~* '^JE[0-9]' then 'Jersey' when l.postcode ~* '^GY[0-9]' then 'Guernsey' when l.postcode ~* '^IM[0-9]' then 'Isle of Man'
 when lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) in ('ireland','eire','republic of ireland') then 'Republic of Ireland'
 when l.source_sheet like '%overseas' then case lower(trim(coalesce(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end,''))) when 'usa' then 'United States' when '' then null else initcap(trim(l.source_fields->>case when l.magazine='gk' then 'I' else 'K' end)) end
 when l.source_sheet like '% UK' and (l.postcode ~* '^[A-Z]{1,2}[0-9][A-Z0-9]?[ ]*[0-9][A-Z]{2}$' or lower(l.source_fields->>'K')='united kingdom') then 'United Kingdom' end as original_mailing_country,
 coalesce(v.club_name,'') ~* '\mgolf[ -]+(club|cub|course|links|centre|resort|complex|& country club)\M' as club_like,
 (coalesce(v.club_name,'')||' '||coalesce(l.source_fields->>'C','')||' '||coalesce(l.source_fields->>'D','')) as org_text,
 d.country as club_country
 from public.portal_original_subscriber_list v join public.portal_legacy_subscriptions l on l.id=v.id
 left join public.portal_club_directory_countries d on d.uid=v.suggested_club_uid
 )
select id,magazine,medium,club_country,original_mailing_country,source_sheet,suggested_club_uid,
 case when club_country in ('United Kingdom','Jersey','Guernsey','Isle of Man') then 'UK, CI & IOM club linked'
 when club_country='Republic of Ireland' then 'Republic of Ireland club linked'
 when manual_revision_id is not null then 'Unclassified'
 when club_like and original_mailing_country in ('United Kingdom','Jersey','Guernsey','Isle of Man') then 'UK, CI & IOM club — link needed'
 when club_like and original_mailing_country='Republic of Ireland' then 'Republic of Ireland club — link needed'
 when club_like and original_mailing_country is not null then 'Overseas club — review'
 when club_match_status in ('No club identified','Outside master geography') and not club_like and (org_text ~* '\m(ltd|limited|gmbh|inc|plc|llp|ag|llc)\M' or org_text ~* 'Tru[- ]Turf') and org_text !~* '\mgolf[ -]+(club|course|links|centre|resort|complex)\M' then 'Other organisation — review'
 else 'Unclassified' end as classification
from original;

commit;
