create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique check (username ~ '^[a-z][a-z0-9_]{2,23}$' and username not in ('admin','mono','support','moderator','security','monosupport','mono_support')),
 display_name text not null check (char_length(btrim(display_name)) between 1 and 48 and display_name !~ '[[:cntrl:]]'),
 status_tag text not null default 'Open to talk' check(status_tag in ('Open to talk','Chilling','Focusing','In transit')),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert(id,username,display_name), update(display_name,status_tag) on public.profiles to authenticated;
create policy own_read on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy own_create on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy own_update on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
