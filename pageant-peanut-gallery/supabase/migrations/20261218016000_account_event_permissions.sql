-- Anonymous sessions also use the authenticated role. Check the verified JWT claim.
create table public.event_editors (
  event_id text not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (event_id, user_id)
);
alter table public.event_editors enable row level security;
grant select, insert, delete on public.event_editors to authenticated;
create policy "Editors and owners can view membership" on public.event_editors for select to authenticated
using (user_id = (select auth.uid()) or exists (
  select 1 from public.events e where e.id = event_id and e.owner_id = (select auth.uid())
));
create policy "Owners can add editors" on public.event_editors for insert to authenticated
with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) and exists (
  select 1 from public.events e where e.id = event_id and e.owner_id = (select auth.uid())
));
create policy "Owners can remove editors" on public.event_editors for delete to authenticated
using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) and exists (
  select 1 from public.events e where e.id = event_id and e.owner_id = (select auth.uid())
));

drop policy if exists "Users can create events they own" on public.events;
create policy "Accounts create events" on public.events for insert to authenticated
with check (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true));
drop policy if exists "Authenticated users can update shared events" on public.events;
create policy "Owners and editors update events" on public.events for update to authenticated
using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) and
  (owner_id = (select auth.uid()) or exists (
    select 1 from public.event_editors m where m.event_id = id and m.user_id = (select auth.uid())
  )))
with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) and
  (owner_id = (select auth.uid()) or exists (
    select 1 from public.event_editors m where m.event_id = id and m.user_id = (select auth.uid())
  )));
drop policy if exists "Owners can delete their events" on public.events;
create policy "Accounts delete owned events" on public.events for delete to authenticated
using (owner_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true));
