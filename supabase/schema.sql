-- SignalOps AI demo telemetry table.
-- This table contains non-sensitive sample incident signals only.
create extension if not exists pgcrypto;

create table if not exists public.incident_events (
  id uuid primary key default gen_random_uuid(),
  incident_id text not null,
  source text not null check (source in ('monitor', 'deploy', 'agent', 'human')),
  title text not null check (char_length(title) between 3 and 120),
  detail text not null default '' check (char_length(detail) <= 500),
  state text not null default 'info' check (state in ('success', 'warning', 'critical', 'info')),
  is_public_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists incident_events_feed_idx
  on public.incident_events (incident_id, created_at desc);

alter table public.incident_events enable row level security;

drop policy if exists "Read public demo incident events" on public.incident_events;
create policy "Read public demo incident events"
  on public.incident_events for select
  to anon, authenticated
  using (is_public_demo = true);

grant select on public.incident_events to anon, authenticated;

-- Enable INSERT notifications for the Supabase Realtime Postgres Changes feed.
do $publication$
begin
  alter publication supabase_realtime add table public.incident_events;
exception when duplicate_object then
  null;
end;
$publication$;
