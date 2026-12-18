create unique index if not exists ballots_one_per_judge_per_event_idx
  on public.ballots (event_id, judge_id);
