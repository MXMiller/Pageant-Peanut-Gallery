-- Upserts need UPDATE privilege when a judge replaces their ballot.
grant update on public.ballots to authenticated;

notify pgrst, 'reload schema';
