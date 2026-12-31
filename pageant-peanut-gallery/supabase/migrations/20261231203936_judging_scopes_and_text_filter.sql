-- Existing categories without a scope remain community (Crunchy) categories.
create or replace function public.contains_blocked_language(value text)
returns boolean language sql immutable strict security invoker set search_path = ''
as $$
  select translate(lower(value), '0134@$', 'oieaas')
    ~ '(^|[^a-z0-9])(fuck|fucking|fucked|fucker|shit|shitty|bitch|bastard|cunt|asshole|dickhead|motherfucker|nigger|faggot|retard)([^a-z0-9]|$)'
$$;
create or replace function public.filter_profile_text()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if public.contains_blocked_language(new.username) then
    raise exception 'Please revise your username. It contains blocked language.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger profiles_filter_text before insert or update of username on public.profiles
for each row execute function public.filter_profile_text();

create or replace function public.filter_event_text()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare item jsonb;
begin
  if public.contains_blocked_language(coalesce(new.name, '') || ' ' || coalesce(new.subtitle, '') || ' ' || coalesce(new.venue, '')) then
    raise exception 'Please revise the event text. It contains blocked language.' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(coalesce(new.categories, '[]'::jsonb)) loop
    if public.contains_blocked_language(coalesce(item->>'name', '') || ' ' || coalesce(item->>'hint', '')) then
      raise exception 'Please revise the category or award text. It contains blocked language.' using errcode = '23514';
    end if;
    if coalesce(item->>'scope', 'unofficial') not in ('official', 'unofficial') then
      raise exception 'Invalid judging scope.' using errcode = '23514';
    end if;
  end loop;
  for item in select value from jsonb_array_elements(coalesce(new.contestants, '[]'::jsonb)) loop
    if public.contains_blocked_language(coalesce(item->>'name', '')) then
      raise exception 'Please revise the contestant name. It contains blocked language.' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;
create trigger events_filter_text before insert or update of name, subtitle, venue, categories, contestants on public.events
for each row execute function public.filter_event_text();

-- Only the creator changes official categories and contestants.
create or replace function public.protect_official_scorecard()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare old_official jsonb; new_official jsonb;
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Event ownership cannot be changed.' using errcode = '42501';
  end if;
  if auth.uid() is not null and auth.uid() is distinct from old.owner_id then
    select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb) into old_official
      from jsonb_array_elements(old.categories) with ordinality where value->>'scope' = 'official';
    select coalesce(jsonb_agg(value order by ordinality), '[]'::jsonb) into new_official
      from jsonb_array_elements(new.categories) with ordinality where value->>'scope' = 'official';
    if old_official is distinct from new_official or old.contestants is distinct from new.contestants then
      raise exception 'Only the event creator can edit official categories and contestants.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger events_protect_official before update on public.events
for each row execute function public.protect_official_scorecard();

-- Registered users can append a community category without editing the event.
create or replace function public.add_unofficial_category(target_event text, category_name text, category_kind text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, true) then
    raise exception 'An account is required.' using errcode = '42501';
  end if;
  if length(btrim(category_name)) not between 1 and 100 or category_kind not in ('score', 'award') then
    raise exception 'Enter a category name of up to 100 characters and a valid type.' using errcode = '23514';
  end if;
  update public.events set categories = categories || jsonb_build_array(jsonb_build_object(
    'id', gen_random_uuid()::text, 'name', btrim(category_name), 'hint', '',
    'kind', category_kind, 'scope', 'unofficial'
  )), updated_at = now() where id = target_event;
  if not found then raise exception 'Event not found.'; end if;
end;
$$;
revoke all on function public.add_unofficial_category(text, text, text) from public;
grant execute on function public.add_unofficial_category(text, text, text) to authenticated;

-- Use the current event definition, and exclude official votes from non-judges.
alter table public.ballots add column if not exists official_judging boolean not null default false;
create or replace function public.enforce_ballot_scopes()
returns trigger language plpgsql security invoker set search_path = ''
as $$
declare event_categories jsonb; event_contestants jsonb; category jsonb; pos bigint;
  entry record; values_array jsonb; official_judge boolean;
begin
  select e.categories, e.contestants into event_categories, event_contestants
    from public.events e where e.id = new.event_id;
  if not found then raise exception 'Event not found.'; end if;
  select not coalesce((auth.jwt()->>'is_anonymous')::boolean, true) and exists(select 1 from public.event_judges j where j.event_id = new.event_id and j.user_id = auth.uid())
    into official_judge;
  new.official_judging := official_judge;
  new.categories := event_categories;
  new.contestants := event_contestants;
  if not official_judge then
    for category, pos in select value, ordinality - 1 from jsonb_array_elements(event_categories) with ordinality loop
      if category->>'scope' = 'official' then
        new.winners := coalesce(new.winners, '{}'::jsonb) - (category->>'id');
        for entry in select key, value from jsonb_each(coalesce(new.scores, '{}'::jsonb)) loop
          values_array := entry.value;
          if jsonb_typeof(values_array) = 'array' then
            values_array := jsonb_set(values_array, array[pos::text], '0'::jsonb, false);
            new.scores := jsonb_set(new.scores, array[entry.key], values_array, false);
          end if;
        end loop;
      end if;
    end loop;
  end if;
  return new;
end;
$$;
create trigger ballots_enforce_scopes before insert or update on public.ballots
for each row execute function public.enforce_ballot_scopes();
notify pgrst, 'reload schema';
