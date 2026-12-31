-- Event creators are organizers. Existing event editors retain organizer access.
create table public.event_judges (
  event_id text not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (event_id, user_id)
);
alter table public.event_judges enable row level security;
grant select, insert, delete on public.event_judges to authenticated;
create policy "Signed-in users can view event judges" on public.event_judges
  for select to authenticated using (true);
create policy "Organizers can add judges" on public.event_judges
  for insert to authenticated with check (
    not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true)
    and (exists (select 1 from public.events e where e.id = event_id and e.owner_id = (select auth.uid()))
      or exists (select 1 from public.event_editors m where m.event_id = event_id and m.user_id = (select auth.uid())))
  );
create policy "Organizers can remove judges" on public.event_judges
  for delete to authenticated using (
    not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true)
    and (exists (select 1 from public.events e where e.id = event_id and e.owner_id = (select auth.uid()))
      or exists (select 1 from public.event_editors m where m.event_id = event_id and m.user_id = (select auth.uid())))
  );

create or replace function public.event_display_role(target_event text, target_user uuid)
returns text language sql stable security invoker set search_path = ''
as $$
  select case
    when exists (select 1 from public.events e where e.id = target_event and e.owner_id = target_user)
      or exists (select 1 from public.event_editors m where m.event_id = target_event and m.user_id = target_user)
      then 'Event Organizer'
    when exists (select 1 from public.event_judges j where j.event_id = target_event and j.user_id = target_user)
      then 'Official Judge'
    else 'Peanut Gallery'
  end
$$;
revoke all on function public.event_display_role(text, uuid) from public;
grant execute on function public.event_display_role(text, uuid) to authenticated;

create or replace function public.sync_ballot_profile()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare
  profile_name text;
begin
  if coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) then
    new.judge_username := 'Anonymous ' || left(new.judge_id::text, 8);
    new.judge_title := 'Peanut Gallery';
  else
    select p.username into profile_name from public.profiles p where p.id = new.judge_id;
    if profile_name is null then raise exception 'A profile is required to submit a ballot'; end if;
    new.judge_username := profile_name;
    new.judge_title := public.event_display_role(new.event_id, new.judge_id);
  end if;
  new.judge_name_key := lower(btrim(new.judge_username));
  return new;
end;
$$;

-- Remove self-selected role labels from historical ballots using current event membership.
alter table public.ballots disable trigger ballots_sync_profile;
update public.ballots b set judge_title = case
  when exists (select 1 from public.events e where e.id = b.event_id and e.owner_id = b.judge_id)
    or exists (select 1 from public.event_editors m where m.event_id = b.event_id and m.user_id = b.judge_id)
    then 'Event Organizer'
  when exists (select 1 from public.event_judges j where j.event_id = b.event_id and j.user_id = b.judge_id)
    then 'Official Judge'
  else 'Peanut Gallery' end;
alter table public.ballots enable trigger ballots_sync_profile;
notify pgrst, 'reload schema';
