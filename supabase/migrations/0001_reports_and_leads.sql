-- TokenTrim schema. Run once in the Supabase SQL editor (or with `supabase db push`).
-- Only the server touches these tables, with the secret key. Row-level security is on
-- with no policies, so the public anon key can't read or write anything.

create table if not exists reports (
  id                text primary key,                -- 10-character random id, unguessable
  created_at        timestamptz not null default now(),
  pricing_version   text not null,                   -- date the prices were checked, e.g. '2026-12-11'
  inputs            jsonb not null,                  -- the workload lines; no personal data
  result            jsonb not null,                  -- snapshot rendered on /r/[id]
  monthly_current   numeric not null,
  monthly_optimized numeric not null,
  annual_savings    numeric not null
);

create index if not exists reports_created_at on reports (created_at);

create table if not exists leads (
  id          uuid primary key default gen_random_uuid(),
  report_id   text references reports (id),
  email       text not null,
  company     text,
  role        text,
  spend_band  text,
  intent      text not null check (intent in ('save_report', 'price_alert', 'call')),
  ip_hash     text,
  created_at  timestamptz not null default now()
);

alter table reports enable row level security;
alter table leads enable row level security;
