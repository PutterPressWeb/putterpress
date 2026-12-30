-- Reader contact channels, voluntary communications, and non-binding paid-print interest.
create table public.portal_reader_contact_preferences (
 user_id uuid primary key references public.portal_profiles(user_id) on delete cascade,
 account_email_kind text not null check(account_email_kind in ('business','personal')),
 additional_email text check(additional_email=lower(additional_email) and length(additional_email) between 3 and 254),
 additional_email_verified_at timestamptz,
 delivery_address text not null default 'account' check(delivery_address in ('account','additional')),
 newsletters boolean not null default false,
 job_opportunities boolean not null default false,
 breaking_news boolean not null default false,
 updated_at timestamptz not null default now(),
 check(additional_email_verified_at is null or additional_email is not null),
 check(delivery_address='account' or (additional_email is not null and additional_email_verified_at is not null))
);
create table public.portal_reader_communication_audit (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.portal_profiles(user_id) on delete cascade,
 newsletters boolean not null,
 job_opportunities boolean not null,
 breaking_news boolean not null,
 delivery_address text not null check(delivery_address in ('account','additional')),
 changed_at timestamptz not null default now()
);
create index portal_reader_communication_audit_user on public.portal_reader_communication_audit(user_id,changed_at);
create table public.portal_reader_email_verifications (
 user_id uuid primary key references public.portal_reader_contact_preferences(user_id) on delete cascade,
 additional_email text not null check(length(additional_email)<=254),
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 expires_at timestamptz not null,
 consumed_at timestamptz
);
create table public.portal_paid_print_interest (
 user_id uuid not null references public.portal_profiles(user_id) on delete cascade,
 magazine text not null check(magazine in ('tgb','gk')),
 state text not null check(state in ('interested','withdrawn')),
 requested_at timestamptz not null default now(),
 primary key(user_id,magazine)
);
do $$ declare t text;begin
 foreach t in array array['portal_reader_contact_preferences','portal_reader_communication_audit','portal_reader_email_verifications','portal_paid_print_interest'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;
revoke update on public.portal_reader_communication_audit from service_role;

create function public.portal_save_reader_contact_preferences(actor uuid,account_kind text,extra_email text,target_address text,wants_newsletters boolean,wants_jobs boolean,wants_breaking boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare previous public.portal_reader_contact_preferences%rowtype; verified_at timestamptz; login_email text; chosen text;
begin
 select lower(email) into login_email from public.portal_profiles where user_id=actor;
 if not found or account_kind is null or account_kind not in ('business','personal') or target_address is null or target_address not in ('account','additional')
   or wants_newsletters is null or wants_jobs is null or wants_breaking is null
   or (extra_email is not null and (extra_email=login_email or length(extra_email)>254 or extra_email<>lower(extra_email) or extra_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')) then return 'invalid';end if;
 select * into previous from public.portal_reader_contact_preferences where user_id=actor for update;
 if previous.additional_email is not distinct from extra_email then verified_at:=previous.additional_email_verified_at;end if;
 chosen:=case when target_address='additional' and verified_at is not null then 'additional' else 'account' end;
 insert into public.portal_reader_contact_preferences(user_id,account_email_kind,additional_email,additional_email_verified_at,delivery_address,newsletters,job_opportunities,breaking_news,updated_at)
 values(actor,account_kind,extra_email,verified_at,chosen,wants_newsletters,wants_jobs,wants_breaking,now())
 on conflict(user_id) do update set account_email_kind=excluded.account_email_kind,additional_email=excluded.additional_email,
 additional_email_verified_at=excluded.additional_email_verified_at,delivery_address=excluded.delivery_address,newsletters=excluded.newsletters,
 job_opportunities=excluded.job_opportunities,breaking_news=excluded.breaking_news,updated_at=now();
 if previous.user_id is null or (previous.newsletters,previous.job_opportunities,previous.breaking_news,previous.delivery_address) is distinct from (wants_newsletters,wants_jobs,wants_breaking,chosen) then
  insert into public.portal_reader_communication_audit(user_id,newsletters,job_opportunities,breaking_news,delivery_address) values(actor,wants_newsletters,wants_jobs,wants_breaking,chosen);
 end if;
 if previous.additional_email is distinct from extra_email then
  update public.portal_reader_email_verifications set consumed_at=now() where user_id=actor and consumed_at is null;
 end if;
 return 'saved';
end $$;

-- The token is an opaque 256-bit secret; only its hash is stored. Confirmation
-- proves control of an address without opening the account or changing login.
create function public.portal_verify_reader_additional_email(hashed_token text)
returns text language plpgsql security invoker set search_path='' as $$
declare verification public.portal_reader_email_verifications%rowtype; pref public.portal_reader_contact_preferences%rowtype;
begin
 if hashed_token is null or hashed_token !~ '^[0-9a-f]{64}$' then return 'invalid';end if;
 select * into verification from public.portal_reader_email_verifications where token_hash=hashed_token;
 if not found or verification.consumed_at is not null or verification.expires_at<=now() then return 'invalid';end if;
 select * into pref from public.portal_reader_contact_preferences where user_id=verification.user_id for update;
 if not found or pref.additional_email is distinct from verification.additional_email then return 'invalid';end if;
 update public.portal_reader_email_verifications set consumed_at=now()
 where token_hash=hashed_token and consumed_at is null and expires_at>now() and additional_email=pref.additional_email;
 if not found then return 'invalid';end if;
 update public.portal_reader_contact_preferences set additional_email_verified_at=now(),updated_at=now() where user_id=pref.user_id;
 return 'verified';
end $$;
revoke all on function public.portal_save_reader_contact_preferences(uuid,text,text,text,boolean,boolean,boolean),public.portal_verify_reader_additional_email(text) from public,anon,authenticated;
grant execute on function public.portal_save_reader_contact_preferences(uuid,text,text,text,boolean,boolean,boolean),public.portal_verify_reader_additional_email(text) to service_role;

-- An explicitly selected, verified delivery address; never target an unverified
-- alternative or an imported circulation email simply because a user opted in.
create view public.portal_reader_email_contacts with(security_invoker=true) as
select p.user_id,p.full_name,p.job_title,p.email as login_email,
 case when c.account_email_kind='business' then p.email when c.account_email_kind='personal' then c.additional_email end as business_email,
 case when c.account_email_kind='personal' then p.email when c.account_email_kind='business' then c.additional_email end as personal_email,
 case when c.account_email_kind='business' then true when c.account_email_kind='personal' then c.additional_email_verified_at is not null else false end as business_verified,
 case when c.account_email_kind='personal' then true when c.account_email_kind='business' then c.additional_email_verified_at is not null else false end as personal_verified,
 case when c.delivery_address='additional' and c.additional_email_verified_at is not null then c.additional_email else p.email end as preferred_email,
 coalesce(c.newsletters,false) as newsletters,coalesce(c.job_opportunities,false) as job_opportunities,coalesce(c.breaking_news,false) as breaking_news
from public.portal_profiles p left join public.portal_reader_contact_preferences c on c.user_id=p.user_id;
revoke all on public.portal_reader_email_contacts from public,anon,authenticated,service_role;
grant select on public.portal_reader_email_contacts to service_role;
