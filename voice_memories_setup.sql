-- =====================================================================
--  ANUSHA'S VOICE MEMORIES  -  Supabase setup
--  Run ONCE in: Dashboard > SQL Editor > New query > paste > Run.
--  Safe to run again. Needs notebook_setup.sql to have been run first
--  (it re-uses the notebook_members table to know who "Sayed" is).
--
--  Privacy model
--   * Storage bucket "voice-memories" is PRIVATE (never public).
--   * The Visitor page may only ADD recordings (write-only "drop box").
--     It can never list, read, change or delete anything.
--   * Only Sayed (signed in with his notebook login) can list, play,
--     download and delete recordings.
--   * No service_role key is used anywhere in the website files.
-- =====================================================================

-- STEP 1 ---------- who is the owner? (re-uses the notebook members) ----
create or replace function public.voice_is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.notebook_members m
                 where m.user_id = auth.uid() and m.name = 'Sayed');
$$;
revoke all on function public.voice_is_owner() from public, anon;
grant execute on function public.voice_is_owner() to authenticated;

-- STEP 2 ---------- metadata table ---------------------------------------
create table if not exists public.voice_memories (
  id               uuid primary key,                       -- created by the phone: stops duplicates
  visitor          text        not null default 'Anusha' check (visitor = 'Anusha'),
  recorded_at      timestamptz not null,
  recorded_date    date        not null,
  recorded_time    time        not null,
  chapter_name     text        check (chapter_name is null or char_length(chapter_name) <= 120),
  game_name        text        check (game_name    is null or char_length(game_name)    <= 120),
  puzzle_number    integer     check (puzzle_number is null or puzzle_number between 1 and 999),
  duration_seconds numeric(8,1) not null check (duration_seconds >= 0 and duration_seconds <= 10800),
  audio_path       text        not null unique,
  mime_type        text        check (mime_type is null or char_length(mime_type) <= 60),
  size_bytes       bigint      check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 26214400)),
  upload_status    text        not null default 'uploaded' check (upload_status = 'uploaded'),
  created_at       timestamptz not null default now(),
  constraint voice_memories_path_shape check (
    audio_path ~ '^anusha/[0-9]{4}-[0-9]{2}/[0-9a-f-]{36}\.(webm|ogg|m4a|mp4)$'
    and audio_path like 'anusha/%/' || id::text || '.%')
);
create index if not exists voice_memories_recorded_idx on public.voice_memories (recorded_at desc);

alter table public.voice_memories enable row level security;
alter table public.voice_memories force  row level security;
revoke all on public.voice_memories from anon, authenticated;
grant insert         on public.voice_memories to anon, authenticated;   -- visitor: add only
grant select, delete on public.voice_memories to authenticated;         -- owner (see policies)

drop policy if exists "voice: visitor adds"   on public.voice_memories;
drop policy if exists "voice: owner reads"    on public.voice_memories;
drop policy if exists "voice: owner deletes"  on public.voice_memories;
create policy "voice: visitor adds"  on public.voice_memories for insert to anon, authenticated with check (true);
create policy "voice: owner reads"   on public.voice_memories for select to authenticated using (public.voice_is_owner());
create policy "voice: owner deletes" on public.voice_memories for delete to authenticated using (public.voice_is_owner());
-- (No UPDATE policy at all: nobody can edit a recording's details.)

-- STEP 3 ---------- private storage bucket -------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-memories', 'voice-memories', false, 26214400,
        array['audio/webm','audio/ogg','audio/mp4','audio/x-m4a'])
on conflict (id) do update
  set public = false, file_size_limit = 26214400,
      allowed_mime_types = array['audio/webm','audio/ogg','audio/mp4','audio/x-m4a'];

drop policy if exists "voice files: visitor adds"  on storage.objects;
drop policy if exists "voice files: owner reads"   on storage.objects;
drop policy if exists "voice files: owner deletes" on storage.objects;
create policy "voice files: visitor adds" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'voice-memories'
    and name ~ '^anusha/[0-9]{4}-[0-9]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webm|ogg|m4a|mp4)$');
create policy "voice files: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'voice-memories' and public.voice_is_owner());
create policy "voice files: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'voice-memories' and public.voice_is_owner());
-- (No UPDATE policy: an existing recording can never be overwritten.)

-- OPTIONAL STRICTER MODE ------------------------------------------------
-- Default above lets the Visitor page add recordings with the public key only
-- (so it works even if Anusha has not signed in to the notebook). If you prefer
-- that ONLY a signed-in member can add recordings, run these two lines.
-- (She then must have opened the notebook and signed in once on her phone;
--  until then recordings simply wait in the queue on her phone.)
--
--   drop policy "voice: visitor adds" on public.voice_memories;
--   create policy "voice: visitor adds" on public.voice_memories for insert to authenticated with check (public.notebook_is_member());
--   drop policy "voice files: visitor adds" on storage.objects;
--   create policy "voice files: visitor adds" on storage.objects for insert to authenticated
--     with check (bucket_id='voice-memories' and public.notebook_is_member());

-- CHECK: should list 1 bucket row (public = false) and 3 policies on each table
select id, public, file_size_limit from storage.buckets where id = 'voice-memories';
select tablename, policyname from pg_policies
 where (schemaname='public' and tablename='voice_memories')
    or (schemaname='storage' and policyname like 'voice files:%') order by 1, 2;
