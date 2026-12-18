# Pageant Peanut Gallery

A social pageant judging app. Judges can find shared events, score contestants on a spreadsheet style scorecard, submit ballots, compare the panel leaderboard, and pick event awards.

## Run the web app

Install dependencies and start Expo for web:

```bash
npm install
npm run web
```

Create a production web export in `dist/` with:

```bash
npx expo export --platform web
```

The project uses Expo Router's server output for dynamic event scorecard pages. Deploy `dist/` to a host that supports Expo's server output.

## Supabase setup

The app uses anonymous Supabase Auth sessions and Postgres for shared events, profiles, and submitted ballots. Judges do not need to create an account or enter an email. Their browser or device keeps a guest session, and they choose the name shown on each ballot. In the Supabase dashboard, enable **Authentication → Sign In / Providers → Anonymous Sign-Ins**. Set these public client values in `.env.local` (the file is ignored by Git):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Apply the SQL migration in `supabase/migrations/20261218002038_initial_pageant_data.sql` using the Supabase SQL Editor. It creates the profiles, events, and ballots tables, their row-level security policies, a profile-on-signup trigger, and live Postgres change publication for events and ballots.

After changing the database, keep the local Supabase migration history in sync before using `supabase db push` for later migrations. The `todos` table and sample row in the initial SQL were a temporary connection check; the follow-up migration drops that table after the check.

## Shared judging

Judges can search all events, open the event scorecard, enter a name, and submit individual ballots without creating an account. Event owners can edit event details and their scorecard. Event changes and ballot submissions are subscribed to in real time. A judge's unfinished ballot and display name are saved locally in that judge's browser or device; submitted ballots are stored in Supabase and appear in the event archive.

## Stack

- Expo SDK 58
- React Native and React Native Web
- Expo Router
- Supabase Auth, Postgres, and Realtime
