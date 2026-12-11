-- =====================================================================
--  OUR NOTEBOOK - FIX / REPAIR MIGRATION  (run ONCE in Supabase > SQL Editor)
--  Safe to re-run. Deletes NO notes, NO favourites, NO users.
--  Does: (1) makes sure the two members are matched to their real Auth user ids,
--        (2) replaces every policy on the 3 notebook tables with the correct set (RLS stays ON),
--        (3) re-applies grants. Needs notebook_setup.sql to have been run before (tables exist).
-- =====================================================================
begin;

-- 1. members: match by e-mail -> auth user id. If a row for the name exists with a stale user id, repair it (no duplicates).
insert into public.notebook_members (user_id, name)
  select id, 'Sayed'  from auth.users where lower(email) = lower('sanvorix@gmail.com')
  on conflict (name) do update set user_id = excluded.user_id;
insert into public.notebook_members (user_id, name)
  select id, 'Anusha' from auth.users where lower(email) = lower('amenaanugida@gmail.com')
  on conflict (name) do update set user_id = excluded.user_id;

-- 2. RLS on (never off)
alter table public.notebook_members   enable row level security;
alter table public.notebook_entries   enable row level security;
alter table public.notebook_favorites enable row level security;

-- helper
create or replace function public.notebook_is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.notebook_members where user_id = auth.uid());
$$;
revoke all on function public.notebook_is_member() from public, anon;
grant execute on function public.notebook_is_member() to authenticated;

-- drop ALL old policies on the 3 tables (old/renamed ones can silently block the other person)
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('notebook_members','notebook_entries','notebook_favorites')
  loop execute format('drop policy %I on public.%I', p.policyname, p.tablename); end loop;
end $$;

-- 3. grants (anon gets nothing)
revoke all on public.notebook_members, public.notebook_entries, public.notebook_favorites from anon;
revoke all on public.notebook_members, public.notebook_entries, public.notebook_favorites from authenticated;
grant select                 on public.notebook_members   to authenticated;
grant select, insert, delete on public.notebook_entries   to authenticated;
grant update (body, title, updated_at) on public.notebook_entries to authenticated;
grant select, insert, delete on public.notebook_favorites to authenticated;

-- 4. policies
create policy "members: read own row" on public.notebook_members for select to authenticated using (user_id = auth.uid());
-- BOTH members read ALL shared entries
create policy "entries: members read all" on public.notebook_entries for select to authenticated using (public.notebook_is_member());
-- each member writes only as themselves
create policy "entries: members write own" on public.notebook_entries for insert to authenticated
  with check (user_id = auth.uid() and public.notebook_is_member()
              and author = (select name from public.notebook_members where user_id = auth.uid()));
create policy "entries: update own" on public.notebook_entries for update to authenticated
  using (user_id = auth.uid() and public.notebook_is_member()) with check (user_id = auth.uid() and public.notebook_is_member());
create policy "entries: delete own" on public.notebook_entries for delete to authenticated
  using (user_id = auth.uid() and public.notebook_is_member());
-- favourites are each person's own bookmarks (by design)
create policy "favs: read own"   on public.notebook_favorites for select to authenticated using (user_id = auth.uid() and public.notebook_is_member());
create policy "favs: add own"    on public.notebook_favorites for insert to authenticated with check (user_id = auth.uid() and public.notebook_is_member());
create policy "favs: delete own" on public.notebook_favorites for delete to authenticated using (user_id = auth.uid() and public.notebook_is_member());

commit;

-- CHECK: exactly 2 rows, and user_id must equal each person's id in Authentication > Users
select m.name, m.user_id, u.email from public.notebook_members m join auth.users u on u.id = m.user_id order by m.name;
