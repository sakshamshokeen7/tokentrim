-- Counters for rate limits and spend caps. Run once in the Supabase SQL editor, after 0001.

create table if not exists quotas (
  key         text primary key,          -- what is limited and for whom, e.g. 'reports:<ip hash>'
  used        numeric not null,
  expires_at  timestamptz not null       -- the count starts again from zero after this
);

create index if not exists quotas_expires_at on quotas (expires_at);

alter table quotas enable row level security;
grant select, insert, update, delete on quotas to service_role;

-- Adds p_amount to a counter if that keeps it within p_limit, and says whether it did.
-- It is a single upsert, so two requests arriving together can't both take the last slot.
-- A negative amount gives some back.
create or replace function take_quota(p_key text, p_amount numeric, p_limit numeric, p_ttl_seconds integer)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  taken boolean;
begin
  if p_amount > p_limit then
    return false;
  end if;

  insert into quotas as q (key, used, expires_at)
  values (p_key, p_amount, now() + make_interval(secs => p_ttl_seconds))
  on conflict (key) do update
    set used       = case when q.expires_at <= now() then excluded.used else q.used + excluded.used end,
        expires_at = case when q.expires_at <= now() then excluded.expires_at else q.expires_at end
    where case when q.expires_at <= now() then 0 else q.used end + excluded.used <= p_limit;
  taken := found;

  -- Now and then, clear out counters nobody needs any more.
  if random() < 0.01 then
    delete from quotas where expires_at < now() - interval '1 day';
  end if;

  return taken;
end;
$$;

revoke execute on function take_quota(text, numeric, numeric, integer) from public, anon, authenticated;
grant execute on function take_quota(text, numeric, numeric, integer) to service_role;
