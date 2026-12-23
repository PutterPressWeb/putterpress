-- After the reviewed master directory and candidate snapshot are imported,
-- the runtime service role can read them but cannot change their contents.
revoke insert on public.portal_club_directory,public.portal_club_match_candidates from service_role;
