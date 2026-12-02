begin;
create table public.route_favorites (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  route_id text not null check (route_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, route_id)
);
alter table public.route_favorites enable row level security;
revoke all on public.route_favorites from public, anon, authenticated;
grant select, delete on public.route_favorites to authenticated;
grant insert (route_id) on public.route_favorites to authenticated;
create policy route_favorites_select on public.route_favorites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy route_favorites_insert on public.route_favorites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy route_favorites_delete on public.route_favorites
  for delete to authenticated using ((select auth.uid()) = user_id);
commit;
