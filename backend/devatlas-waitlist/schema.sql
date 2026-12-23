-- Standalone DevAtlas objects only. Does not change existing app tables or auth.
begin;
create table public.devatlas_waitlist_subscribers (
  email text primary key check (email = lower(btrim(email)) and char_length(email) between 5 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  created_at timestamptz not null default now(),
  consent_version text not null default 'devatlas-updates-v1' check (consent_version = 'devatlas-updates-v1'),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);
alter table public.devatlas_waitlist_subscribers enable row level security;
revoke all on public.devatlas_waitlist_subscribers from public, anon, authenticated;
grant select, insert on public.devatlas_waitlist_subscribers to service_role;
create index devatlas_waitlist_created_idx on public.devatlas_waitlist_subscribers (created_at);

-- SECURITY INVOKER: callable only by the server's service role. No client
-- can query, insert or enumerate addresses via the exposed Data API.
create function public.devatlas_waitlist_join(p_email text, p_consent boolean)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  normalized text := pg_catalog.lower(pg_catalog.btrim(p_email));
begin
  if p_consent is distinct from true or normalized is null
    or pg_catalog.char_length(normalized) not between 5 and 254
    or normalized !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    or pg_catalog.char_length(pg_catalog.split_part(normalized, '@', 1)) > 64 then
    return false;
  end if;
  -- Serialize this one short operation to avoid races in the signup cap.
  perform pg_catalog.pg_advisory_xact_lock(113037201, 17);
  if (select count(*) from public.devatlas_waitlist_subscribers where created_at >= pg_catalog.now() - interval '1 day') >= 250
     or (select count(*) from public.devatlas_waitlist_subscribers) >= 10000 then
    return false;
  end if;
  insert into public.devatlas_waitlist_subscribers (email)
  values (normalized)
  on conflict (email) do nothing;
  return true;
end;
$$;
revoke all on function public.devatlas_waitlist_join(text, boolean) from public, anon, authenticated;
grant execute on function public.devatlas_waitlist_join(text, boolean) to service_role;
commit;
