alter table public.ballots
  add column if not exists judge_name_key text;

update public.ballots
set judge_name_key = lower(btrim(judge_username))
where judge_name_key is null;

create or replace function public.sync_ballot_judge_name_key()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.judge_name_key := lower(btrim(new.judge_username));
  return new;
end;
$$;

drop trigger if exists ballots_sync_judge_name_key on public.ballots;
create trigger ballots_sync_judge_name_key
before insert or update of judge_username on public.ballots
for each row execute function public.sync_ballot_judge_name_key();

drop index if exists public.ballots_one_per_judge_per_event_idx;

create unique index if not exists ballots_one_per_name_per_event_idx
  on public.ballots (event_id, judge_name_key);

drop policy if exists "Judges can update their own ballots" on public.ballots;
create policy "Judges can update their own ballots"
  on public.ballots
  for update
  to authenticated
  using ((select auth.uid()) = judge_id)
  with check ((select auth.uid()) = judge_id);
