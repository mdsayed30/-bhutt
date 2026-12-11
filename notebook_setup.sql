-- =====================================================================
--  OUR NOTEBOOK  -  Supabase setup (run ONCE in: Dashboard > SQL Editor)
--  Private notebook for exactly two people: Sayed and Anusha.
--  Safe to run again (it will not duplicate anything).
--
--  BEFORE you run this: create the two logins (see SETUP.md, step 2),
--  then change the two e-mail addresses in STEP 3 at the bottom.
-- =====================================================================

-- STEP 1 ---------- tables --------------------------------------------
create table if not exists public.notebook_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null unique check (name in ('Sayed', 'Anusha'))
);

create table if not exists public.notebook_entries (
  id         uuid primary key default gen_random_uuid(),
  section    smallint    not null check (section between 1 and 5),
  author     text        not null check (author in ('Sayed', 'Anusha')),
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  body       text        not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists notebook_entries_section_created_idx
  on public.notebook_entries (section, created_at desc);

-- STEP 1b ---------- V8 additions (letters, edit, favourites). Safe on an existing notebook ----
alter table public.notebook_entries add column if not exists kind       text not null default 'page';
alter table public.notebook_entries add column if not exists title      text;
alter table public.notebook_entries add column if not exists recipient  text;
alter table public.notebook_entries add column if not exists updated_at timestamptz;

alter table public.notebook_entries drop constraint if exists notebook_entries_section_check;
alter table public.notebook_entries drop constraint if exists notebook_entries_shape_check;
alter table public.notebook_entries drop constraint if exists notebook_entries_body_check;
alter table public.notebook_entries drop constraint if exists notebook_entries_body_len;
alter table public.notebook_entries drop constraint if exists notebook_entries_title_len;
alter table public.notebook_entries add constraint notebook_entries_body_len check (char_length(btrim(body)) between 1 and 10000);
alter table public.notebook_entries add constraint notebook_entries_title_len check (title is null or char_length(title) <= 120);
alter table public.notebook_entries add constraint notebook_entries_shape_check check (
  (kind = 'page'   and section between 1 and 5 and recipient is null)
  or (kind = 'letter' and section = 6 and recipient in ('Sayed', 'Anusha') and recipient <> author
      and title is not null and char_length(btrim(title)) between 1 and 120)
);

-- favourites: each person's own bookmarks (private to that person)
create table if not exists public.notebook_favorites (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_id uuid not null references public.notebook_entries (id) on delete cascade,
  primary key (user_id, entry_id)
);

-- STEP 2 ---------- privacy (Row Level Security) -----------------------
alter table public.notebook_members enable row level security;
alter table public.notebook_entries enable row level security;
alter table public.notebook_members force row level security;
alter table public.notebook_entries force row level security;

-- nobody that is not logged in gets anything
revoke all on public.notebook_members from anon;
revoke all on public.notebook_entries from anon;
revoke all on public.notebook_members from authenticated;
revoke all on public.notebook_entries from authenticated;
grant select         on public.notebook_members to authenticated;   -- to learn "who am I"
grant select, insert, delete on public.notebook_entries to authenticated;
-- UPDATE only on the text columns (see STEP 2b): author / section / kind / created_at can never be changed

-- helper: is the logged-in user one of the two members?
create or replace function public.notebook_is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.notebook_members where user_id = auth.uid());
$$;
revoke all on function public.notebook_is_member() from public, anon;
grant execute on function public.notebook_is_member() to authenticated;

drop policy if exists "members: read own row"        on public.notebook_members;
drop policy if exists "entries: members read all"    on public.notebook_entries;
drop policy if exists "entries: members write own"   on public.notebook_entries;
drop policy if exists "entries: delete own"          on public.notebook_entries;

-- the members table can only be READ (own row). Nobody can add themselves from the website.
create policy "members: read own row" on public.notebook_members
  for select to authenticated using (user_id = auth.uid());

-- both members can read every page
create policy "entries: members read all" on public.notebook_entries
  for select to authenticated using (public.notebook_is_member());

-- a member can only add a page as THEMSELVES (author must be their own name)
create policy "entries: members write own" on public.notebook_entries
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.notebook_is_member()
    and author = (select name from public.notebook_members where user_id = auth.uid())
  );

-- a member can delete only their own pages
create policy "entries: delete own" on public.notebook_entries
  for delete to authenticated using (user_id = auth.uid() and public.notebook_is_member());

-- STEP 2b ---------- editing: a member can edit ONLY their own text (never someone else's) ----
grant update (body, title, updated_at) on public.notebook_entries to authenticated;
drop policy if exists "entries: update own" on public.notebook_entries;
create policy "entries: update own" on public.notebook_entries
  for update to authenticated
  using (user_id = auth.uid() and public.notebook_is_member())
  with check (user_id = auth.uid() and public.notebook_is_member());
create or replace function public.notebook_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists notebook_entries_touch on public.notebook_entries;
create trigger notebook_entries_touch before update on public.notebook_entries
  for each row execute function public.notebook_touch();

-- favourites: privacy rules (needs the helper function above)
alter table public.notebook_favorites enable row level security;
alter table public.notebook_favorites force row level security;
revoke all on public.notebook_favorites from anon;
revoke all on public.notebook_favorites from authenticated;
grant select, insert, delete on public.notebook_favorites to authenticated;
drop policy if exists "favs: read own"   on public.notebook_favorites;
drop policy if exists "favs: add own"    on public.notebook_favorites;
drop policy if exists "favs: delete own" on public.notebook_favorites;
create policy "favs: read own"   on public.notebook_favorites for select to authenticated using (user_id = auth.uid() and public.notebook_is_member());
create policy "favs: add own"    on public.notebook_favorites for insert to authenticated with check (user_id = auth.uid() and public.notebook_is_member());
create policy "favs: delete own" on public.notebook_favorites for delete to authenticated using (user_id = auth.uid() and public.notebook_is_member());

-- live updates (Realtime respects the policies above)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notebook_entries') then
    alter publication supabase_realtime add table public.notebook_entries;
  end if;
end $$;

-- STEP 3 ---------- WHO may use the notebook  (EDIT THE TWO E-MAILS) ----
--  Use the exact e-mails of the two users you created in Authentication > Users.
insert into public.notebook_members (user_id, name)
  select id, 'Sayed'  from auth.users where lower(email) = lower('PUT_SAYED_EMAIL_HERE')
  on conflict do nothing;
insert into public.notebook_members (user_id, name)
  select id, 'Anusha' from auth.users where lower(email) = lower('PUT_ANUSHA_EMAIL_HERE')
  on conflict do nothing;

-- CHECK: this should show exactly 2 rows (Sayed, Anusha)
select name, user_id from public.notebook_members order by name;
