-- Titles are self-selected display labels and do not grant event permissions.
alter table public.profiles alter column title set default 'Audience Member';
update public.profiles set title = 'Audience Member' where title = 'Peanut Gallery Judge';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username, title)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), 'judge_' || left(replace(new.id::text, '-', ''), 8)),
    'Audience Member'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

alter table public.ballots add column if not exists judge_title text;

-- Record the current profile name and title when a ballot is submitted.
create or replace function public.sync_ballot_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  profile_name text;
  profile_title text;
begin
  if coalesce((select (auth.jwt()->>'is_anonymous')::boolean), true) then
    new.judge_username := 'Anonymous ' || left(new.judge_id::text, 8);
    new.judge_title := 'Audience Member';
  else
    select p.username, p.title into profile_name, profile_title
      from public.profiles p where p.id = new.judge_id;
    if profile_name is null then
      raise exception 'A profile is required to submit a ballot';
    end if;
    new.judge_username := profile_name;
    new.judge_title := case when profile_title in ('Judge', 'Event Organizer')
      then profile_title else 'Audience Member' end;
  end if;
  new.judge_name_key := lower(btrim(new.judge_username));
  return new;
end;
$$;

drop trigger if exists ballots_sync_profile on public.ballots;
create trigger ballots_sync_profile
before insert or update on public.ballots
for each row execute function public.sync_ballot_profile();

notify pgrst, 'reload schema';
