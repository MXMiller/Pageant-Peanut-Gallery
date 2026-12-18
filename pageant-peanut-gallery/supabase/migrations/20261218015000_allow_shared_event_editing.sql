drop policy if exists "Owners can update their events" on public.events;

create policy "Authenticated users can update shared events"
  on public.events
  for update
  to authenticated
  using (true)
  with check (true);

-- Let participants edit event details and scorecards without changing event ownership.
revoke update on public.events from authenticated;
grant update (name, subtitle, venue, status, color, categories, contestants, updated_at)
  on public.events to authenticated;
