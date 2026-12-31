-- Rename the existing audience display title.
alter table public.profiles alter column title set default 'Peanut Gallery';
update public.profiles set title = 'Peanut Gallery' where title = 'Audience Member';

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
    'Peanut Gallery'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Preserve historical ballot names while updating their display titles.
alter table public.ballots disable trigger ballots_sync_profile;
update public.ballots set judge_title = 'Peanut Gallery' where judge_title = 'Audience Member';
alter table public.ballots enable trigger ballots_sync_profile;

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
    new.judge_title := 'Peanut Gallery';
  else
    select p.username, p.title into profile_name, profile_title
      from public.profiles p where p.id = new.judge_id;
    if profile_name is null then
      raise exception 'A profile is required to submit a ballot';
    end if;
    new.judge_username := profile_name;
    new.judge_title := case when profile_title in ('Judge', 'Event Organizer')
      then profile_title else 'Peanut Gallery' end;
  end if;
  new.judge_name_key := lower(btrim(new.judge_username));
  return new;
end;
$$;

notify pgrst, 'reload schema';
