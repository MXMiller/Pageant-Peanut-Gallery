-- All categories and ballots share one scorecard. Keep the text filter.
drop trigger if exists ballots_enforce_scopes on public.ballots;
drop function if exists public.enforce_ballot_scopes();
drop trigger if exists events_protect_official on public.events;
drop function if exists public.protect_official_scorecard();
drop function if exists public.add_unofficial_category(text, text, text);

-- The old scope and official_judging fields may remain in historical data.
-- The app ignores them, so existing scores and category indices stay intact.
notify pgrst, 'reload schema';
