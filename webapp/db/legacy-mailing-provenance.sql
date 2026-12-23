alter table public.portal_legacy_subscriptions
  add column source_fields jsonb,
  add column source_sheet text,
  add column source_row integer,
  add column suggested_club_uid text,
  add column club_match_status text;
comment on column public.portal_legacy_subscriptions.source_fields is 'Original source cells A–K, retained unchanged for audit and printer reconciliation.';
comment on column public.portal_legacy_subscriptions.suggested_club_uid is 'High-confidence reconciliation club ID; provisional only, not recipient/address verification.';
comment on column public.portal_legacy_subscriptions.club_match_status is 'Reconciliation classification; not a verified subscription.';
