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

The project uses a single-page web export. Deploy `dist/` with an SPA fallback to `index.html` for routes such as `/reset-password` and event pages.

## Supabase setup

The app uses anonymous Supabase Auth sessions and Postgres for shared events, profiles, and submitted ballots. Judges can submit anonymous ballots without an account. Their browser or device keeps a guest session. Accounts use email, username, and password, and can manage events according to the event permissions. In the Supabase dashboard, enable **Authentication → Sign In / Providers → Anonymous Sign-Ins**. Set these public client values in `.env.local` (the file is ignored by Git):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Apply the SQL migration in `supabase/migrations/20261218002038_initial_pageant_data.sql` using the Supabase SQL Editor. It creates the profiles, events, and ballots tables, their row-level security policies, a profile-on-signup trigger, and live Postgres change publication for events and ballots.

Enable the Email provider as well as Anonymous Sign-Ins. In **Authentication → URL Configuration**, set the Site URL to your production website and add your website's `/profile` and `/reset-password` URLs to the redirect allow list. Add equivalent localhost URLs for development. Password reset emails use the account email and return to the reset-password page. Use the default Supabase recovery email link template or ensure your custom template preserves the redirect URL.

After changing the database, keep the local Supabase migration history in sync before using `supabase db push` for later migrations. The `todos` table and sample row in the initial SQL were a temporary connection check; the follow-up migration drops that table after the check.

## Shared judging

Judges can search all events, open the event scorecard, enter a name, and submit individual ballots without creating an account. Event owners and invited editors can edit event details and their scorecard. Event changes and ballot submissions are subscribed to in real time. A judge's unfinished ballot and display name are saved locally in that judge's browser or device; submitted ballots are stored in Supabase and appear in the event archive.

## Stack

- Expo SDK 58
- React Native and React Native Web
- Expo Router
- Supabase Auth, Postgres, and Realtime

## Event roles

Event creators are Event Organizers. Existing event editors retain organizer access. Organizers can manage Official Judges by username in the event editor. Everyone else is in the Peanut Gallery. Roles are scoped to each event and recorded on ballots when submitted. Profile titles no longer control roles.

Apply the migrations in `supabase/migrations/`, including `20261231200714_event_scoped_roles.sql`, before deploying the updated app.

## Event QR codes and text filtering

Use **QR** on an event page to display a code linking directly to that event. On the web, the code uses the current website's origin, so share it from the deployed site for public access.

All ballots use one scorecard and leaderboard. The Supabase text filter blocks listed offensive words in profile and event text. It also catches some common substitutions and can miss other offensive content or flag innocent text. Review the word list in the migration as needed.

Apply all migrations in order, including the follow-up that removes the judging split, before deploying this version. If the earlier judging migration was already applied, the follow-up removes its restrictions and combines categories into the single scorecard. Scores previously removed by the earlier migration cannot be recovered automatically.

### To-do:
- A way to distinguish between the official categories with an official leaderboard and unofficial categories with an unofficial leaderboard. The user who made the event can edit official categories and contestants. Smooth Peanut gallery and Crunchy Peanut Gallery.
- Google-maps integration for event locations. 
- Getting event info from third party API's? 
- $10 fee to vote on official categories. Fundraiser for a special scholarship. 
- QR-code download link?
- Official pageant branding. 
- Auto-mod for text fields. 
- Users can be Salty Peanuts and Roasted peanuts. Maybe let users join teams?