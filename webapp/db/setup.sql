-- Apply only to the new, company-owned Putter Press Supabase project.
-- Review in SQL Editor before executing. No actual addresses are committed.
begin;

create table if not exists public.contact_destinations (
  enquiry text primary key check (enquiry in ('campaign','advertising','editorial','accounts','partnerships','general')),
  recipient text,
  active boolean not null default false,
  constraint contact_recipient_required check (
    not active or (recipient is not null and length(recipient) between 3 and 254 and
    recipient ~ '^[^[:space:]@<>(),;:"]+@[^[:space:]@<>(),;:"]+\.[^[:space:]@<>(),;:"]+$')
  )
);
alter table public.contact_destinations enable row level security;
revoke all on public.contact_destinations from public, anon, authenticated;
grant select on public.contact_destinations to service_role;
insert into public.contact_destinations (enquiry)
values ('campaign'),('advertising'),('editorial'),('accounts'),('partnerships'),('general')
on conflict (enquiry) do nothing;

create table if not exists public.contact_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null check (hits > 0),
  primary key (bucket, window_start)
);
alter table public.contact_rate_limits enable row level security;
revoke all on public.contact_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.contact_rate_limits to service_role;

-- Security INVOKER, callable only by the backend service role.
-- Fixed ten-minute client bucket (5) plus hourly site-wide bucket (100).
create or replace function public.consume_contact_quota(client_key text)
returns boolean language plpgsql security invoker
set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  client_window timestamptz := date_bin(interval '10 minutes', now_at, '2000-01-01 UTC'::timestamptz);
  global_window timestamptz := date_bin(interval '1 hour', now_at, '2000-01-01 UTC'::timestamptz);
  client_hits integer;
  global_hits integer;
begin
  if client_key is null or client_key !~ '^[a-f0-9]{64}$' then return false; end if;
  delete from public.contact_rate_limits where window_start < now_at - interval '24 hours';
  insert into public.contact_rate_limits (bucket, window_start, hits)
  values ('client:' || client_key, client_window, 1)
  on conflict (bucket, window_start)
  do update set hits = public.contact_rate_limits.hits + 1
  returning hits into client_hits;
  if client_hits > 5 then return false; end if;
  insert into public.contact_rate_limits (bucket, window_start, hits)
  values ('global', global_window, 1)
  on conflict (bucket, window_start)
  do update set hits = public.contact_rate_limits.hits + 1
  returning hits into global_hits;
  return global_hits <= 100;
end;
$$;
revoke all on function public.consume_contact_quota(text) from public, anon, authenticated;
grant execute on function public.consume_contact_quota(text) to service_role;

commit;
