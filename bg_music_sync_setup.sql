-- =====================================================================
--  BACKGROUND MUSIC LIVE SYNC  -  Supabase setup
--  Run once in: Dashboard > SQL Editor
--  Safe to re-run.
--
--  Owner uploads the chosen song slice; Visitor reads it live.
--  Does NOT touch voice_memories or notebook tables.
-- =====================================================================

-- STEP 1 ---------- site_config (metadata) ------------------------------
create table if not exists public.site_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_config enable row level security;
alter table public.site_config force row level security;

revoke all on public.site_config from anon, authenticated;
grant select on public.site_config to anon, authenticated;
grant insert, update, delete on public.site_config to authenticated;

drop policy if exists "site_config: public read" on public.site_config;
drop policy if exists "site_config: members write" on public.site_config;
create policy "site_config: public read" on public.site_config
  for select to anon, authenticated using (true);
create policy "site_config: members write" on public.site_config
  for all to authenticated
  using (public.notebook_is_member())
  with check (public.notebook_is_member());

-- STEP 2 ---------- public storage bucket for the music file ------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-assets',
  'site-assets',
  true,
  10485760,
  array['audio/wav','audio/wave','audio/x-wav','application/octet-stream']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 10485760,
      allowed_mime_types = array['audio/wav','audio/wave','audio/x-wav','application/octet-stream'];

drop policy if exists "site-assets: public read" on storage.objects;
drop policy if exists "site-assets: members write" on storage.objects;
drop policy if exists "site-assets: members update" on storage.objects;
drop policy if exists "site-assets: members delete" on storage.objects;

create policy "site-assets: public read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'site-assets');

create policy "site-assets: members write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-assets' and public.notebook_is_member());

create policy "site-assets: members update" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-assets' and public.notebook_is_member())
  with check (bucket_id = 'site-assets' and public.notebook_is_member());

create policy "site-assets: members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-assets' and public.notebook_is_member());
