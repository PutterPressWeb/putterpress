-- Putter Press portal foundation. Additive; leaves the master club data and
-- existing contact destinations untouched. Apply once to the company project.
begin;

create table public.portal_admin_invites (
  email text primary key check (email = lower(email) and length(email) <= 254),
  display_name text not null check (length(display_name) between 1 and 120),
  user_id uuid unique references auth.users(id) on delete set null,
  active boolean not null default true,
  invited_at timestamptz not null default now(),
  activated_at timestamptz
);

create table public.portal_role_grants (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','reader','club_manager','greenkeeper','advertiser','staff')),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.portal_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  club_name text,
  job_title text,
  registered_at timestamptz not null default now(),
  registration_source text check (registration_source in ('tgb','gk','web','other'))
);

-- Each legacy row is one mailing-list subscription, not necessarily one person.
-- Keep the mailing snapshots intact and link verified registrations separately.
create table public.portal_legacy_subscriptions (
  id uuid primary key default gen_random_uuid(),
  magazine text not null check (magazine in ('tgb','gk')),
  medium text not null check (medium in ('print','digital')),
  source_ref text not null,
  recipient_name text,
  email text,
  job_title text,
  club_name text,
  address text,
  postcode text,
  imported_at timestamptz not null default now(),
  unique (magazine, medium, source_ref),
  unique (id, magazine, medium)
);
create index portal_legacy_name_idx on public.portal_legacy_subscriptions (recipient_name);
create table public.portal_circulation_baselines (
  magazine text not null check (magazine in ('tgb','gk')),
  medium text not null check (medium in ('print','digital')),
  completed_at timestamptz,
  source_label text,
  primary key (magazine, medium)
);
insert into public.portal_circulation_baselines (magazine,medium)
values ('tgb','print'),('tgb','digital'),('gk','print'),('gk','digital');

create table public.portal_subscriptions (
  user_id uuid not null references public.portal_profiles(user_id) on delete cascade,
  magazine text not null check (magazine in ('tgb','gk')),
  medium text not null check (medium in ('print','digital')),
  status text not null default 'pending' check (status in ('pending','active','paused','cancelled')),
  legacy_subscription_id uuid unique,
  primary key (user_id, magazine, medium),
  foreign key (legacy_subscription_id, magazine, medium)
    references public.portal_legacy_subscriptions(id, magazine, medium)
);
create index portal_subscriptions_circulation_idx on public.portal_subscriptions (magazine,medium,status);
create table public.portal_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits int not null check (hits > 0),
  primary key (bucket, window_start)
);

create table public.portal_route_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null references auth.users(id),
  enquiry text not null references public.contact_destinations(enquiry),
  old_recipient text,
  new_recipient text,
  old_active boolean not null,
  new_active boolean not null,
  changed_at timestamptz not null default now()
);

-- None of these tables are available to anonymous/authenticated Data API clients.
-- Every operation goes through authenticated, authorised server-side code.
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'portal_admin_invites','portal_role_grants','portal_profiles',
    'portal_legacy_subscriptions','portal_circulation_baselines','portal_subscriptions',
    'portal_rate_limits','portal_route_audit'
  ] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('revoke all on public.%I from public, anon, authenticated',tbl);
    execute format('grant select, insert, update, delete on public.%I to service_role',tbl);
  end loop;
end $$;
-- Original lists and audit log are append-only for the application backend.
revoke update, delete on public.portal_legacy_subscriptions from service_role;
revoke update, delete on public.portal_route_audit from service_role;

create function public.portal_is_admin(actor uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.portal_role_grants r
    join public.portal_admin_invites i on i.user_id=r.user_id
    where r.user_id=actor and r.role='admin' and i.active and i.activated_at is not null
  );
$$;

-- Called only by the service role after Supabase Auth verifies the email token
-- and confirms the password update. No public access to this function.
create function public.portal_activate_admin(actor uuid, verified_email text)
returns boolean language plpgsql security invoker set search_path = ''
as $$
begin
  if actor is null or verified_email is null then return false; end if;
  update public.portal_admin_invites set user_id=actor, activated_at=coalesce(activated_at,now())
  where email=lower(verified_email) and active and (user_id is null or user_id=actor);
  if not found then return false; end if;
  insert into public.portal_role_grants(user_id,role) values (actor,'admin') on conflict do nothing;
  return true;
end $$;

create function public.portal_consume_quota(ip_key text, email_key text, flow text)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  w timestamptz := date_bin(interval '10 minutes',clock_timestamp(),'2000-01-01 UTC'::timestamptz);
  ip_hits int; email_hits int; total_hits int; cap int;
begin
  if ip_key !~ '^[a-f0-9]{64}$' or email_key !~ '^[a-f0-9]{64}$'
    or flow not in ('setup','signin') then return false; end if;
  cap := case when flow='setup' then 5 else 12 end;
  delete from public.portal_rate_limits where window_start < now() - interval '24 hours';
  insert into public.portal_rate_limits values(flow||':ip:'||ip_key,w,1)
  on conflict(bucket,window_start) do update set hits=public.portal_rate_limits.hits+1
  returning hits into ip_hits;
  insert into public.portal_rate_limits values(flow||':email:'||email_key,w,1)
  on conflict(bucket,window_start) do update set hits=public.portal_rate_limits.hits+1
  returning hits into email_hits;
  if ip_hits > cap or email_hits > cap then return false; end if;
  insert into public.portal_rate_limits values(flow||':global',w,1)
  on conflict(bucket,window_start) do update set hits=public.portal_rate_limits.hits+1
  returning hits into total_hits;
  return total_hits <= 120;
end $$;

create function public.portal_update_destination(actor uuid, target_enquiry text, new_address text, enabled boolean)
returns boolean language plpgsql security invoker set search_path = ''
as $$
declare previous public.contact_destinations%rowtype;
begin
  if not public.portal_is_admin(actor) then return false; end if;
  select * into previous from public.contact_destinations where enquiry=target_enquiry for update;
  if not found then return false; end if;
  if enabled and (new_address is null or length(new_address) > 254 or new_address !~ '^[^[:space:]@<>(),;:"]+@[^[:space:]@<>(),;:"]+\.[^[:space:]@<>(),;:"]+$') then return false; end if;
  update public.contact_destinations set recipient=new_address, active=enabled where enquiry=target_enquiry;
  insert into public.portal_route_audit(actor_id,enquiry,old_recipient,new_recipient,old_active,new_active)
    values(actor,target_enquiry,previous.recipient,new_address,previous.active,enabled);
  return true;
end $$;
grant update on public.contact_destinations to service_role;

create function public.portal_admin_summary(actor uuid)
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
        from public.portal_legacy_subscriptions group by 1
      ) q
    ),'[]'::jsonb)
  );
end $$;

revoke all on function public.portal_is_admin(uuid) from public,anon,authenticated;
revoke all on function public.portal_activate_admin(uuid,text) from public,anon,authenticated;
revoke all on function public.portal_consume_quota(text,text,text) from public,anon,authenticated;
revoke all on function public.portal_update_destination(uuid,text,text,boolean) from public,anon,authenticated;
revoke all on function public.portal_admin_summary(uuid) from public,anon,authenticated;
grant execute on function public.portal_is_admin(uuid),public.portal_activate_admin(uuid,text),public.portal_consume_quota(text,text,text),
  public.portal_update_destination(uuid,text,text,boolean),public.portal_admin_summary(uuid) to service_role;
commit;
