# Watchlist

Track what I'm watching, where I'm watching it, and exactly where I left off
(season, episode, and timestamp in the episode).

Built with **Angular 21** (standalone components, signals, zoneless),
**Supabase** for database + auth, deployed on **Vercel**.

---

## Running it locally

```bash
npm install     # once
npm start       # dev server on http://localhost:4200
```

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with hot reload |
| `npm run build` | Production build into `dist/watchlist/browser` |
| `npm test` | Run unit tests (Vitest) |
| `npm run generate-env` | Rebuild `src/environments/` from `.env` by hand (rarely needed) |
| `npx ng generate component features/shows/show-list` | Scaffold a new component |

---

## Configuration

Copy `.env.example` to `.env` and fill it in. Values come from the Supabase
dashboard under **Project Settings → Data API**.

```
SUPABASE_URL=https://yourproject.supabase.co
SUPABASE_ANON_KEY=eyJhbGci...
```

Angular cannot read `.env` at runtime. It compiles to static files with no
server behind them, so configuration has to be baked in at *build* time.
`scripts/generate-env.mjs` does that, writing `src/environments/environment.ts`
and `environment.development.ts` from your `.env`. It runs automatically before
`start`, `build`, and `test` via npm's `pre` hooks, so you never invoke it
by hand.

Those two generated files are gitignored, as is `.env`. Only `.env.example` is
committed.

**On Vercel** there is no `.env` file, so set the same two variables under
Project Settings → Environment Variables. The script prefers real environment
variables over the file, so one code path covers both.

### Which key goes where

| Key | Belongs in `.env`? | Shipped to the browser? |
| --- | --- | --- |
| `SUPABASE_ANON_KEY` | yes | yes — public by design; RLS is the real protection |
| `TMDB_API_KEY` | yes | **no** — the generator ignores it; it belongs in an Edge Function |
| Supabase `service_role` key | **never** | never — it bypasses RLS entirely |

---

## Database

Schema lives in `supabase/migrations/`. To apply it: Supabase dashboard → SQL
Editor → New query → paste the file → Run.

Three tables:

- **`titles`** — cached metadata from AniList or TMDB, tagged with `source` and
  `source_id`. Shared, no `user_id`. Gets overwritten on every re-sync, which is
  precisely why your progress does not live here.
- **`services`** — where you watch things. Yours. Starts empty and grows as you
  type new ones, so a random streaming site is a first-class citizen alongside
  Netflix.
- **`watch_entries`** — your progress: status, season, episode,
  `position_seconds`, rating, notes. One row per (user, title).

Row Level Security is enabled on all three. `services` and `watch_entries` are
restricted to `user_id = auth.uid()`. `titles` is readable and insertable by any
signed-in user, since it is a shared cache with nothing private in it.

---

## Metadata sources

Anime is the primary use case, so **AniList** is the primary source. **TVmaze**
covers Western TV. **TMDB** is movies only, and comes last.

| | AniList | TVmaze | TMDB |
| --- | --- | --- | --- |
| Covers | anime | Western TV | movies |
| API key | **none** | **none** | **required** |
| CORS | `*` | `*` | `*` |
| Safe to call from the browser | yes | yes | **no** — would expose the key |
| Rate limit | 30/min per IP | ~20 per 10s per IP | per key, shared by all users |
| Images | full URLs | full URLs | partial paths |
| Protocol | GraphQL | REST | REST |

All three allow browser requests. The difference is the key.

AniList and TVmaze need none, so Angular calls `https://graphql.anilist.co` and
`https://api.tvmaze.com` **directly** — nothing server-side, nothing to leak.
Their rate limits apply per visitor's IP rather than to one shared address, so
for a personal app they effectively never trigger.

TMDB technically works from the browser too, but the key would be sitting in the
JS bundle for anyone to lift, and TMDB's rate limit is per *key* — one abuser
throttles every user of the app. So it goes behind a Supabase Edge Function,
with the key set via `npx supabase secrets set TMDB_API_KEY=...`.

TMDB's signup form also demands an application URL, so request the key *after*
the first Vercel deploy, when you have one to give it.

Anime episode numbering is usually absolute — "episode 47", not "season 3
episode 11" — and split cours are frequently separate AniList entries. So
`watch_entries.season` is nullable: leave it null for anime and use `episode`
alone.

---

## Project layout

```
src/
  app/
    core/                 # app-wide singletons: services, guards, models
      supabase/
        supabase.ts       # the one Supabase client + reactive session state
      models/             # TypeScript interfaces for DB rows
    features/             # one folder per feature area (shows, tracking, auth)
    shared/               # reusable dumb components, pipes, directives
    app.ts                # root component (the shell)
    app.html              # shell markup - header + <router-outlet />
    app.routes.ts         # URL to component map (currently empty)
    app.config.ts         # app-wide providers (router, http, etc.)
  environments/           # GENERATED from .env - do not edit
  styles.scss             # global styles + CSS variables
scripts/
  generate-env.mjs        # .env -> src/environments/*.ts
supabase/
  migrations/             # .sql files defining tables and RLS policies
```

---

## Deploying to Vercel

`vercel.json` is already configured: build command, output directory, and the
SPA rewrite that sends every unknown URL to `index.html` so Angular's router can
handle it. Without that rewrite, refreshing the page on `/shows/42` returns a
404.

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Environment Variables.
4. Deploy.

---

## Notes and gotchas

- **Node version.** Angular 22 needs Node ≥ 24.15 and this machine has 24.12, so
  the project is pinned to Angular 21. To upgrade later: update Node, then run
  `npx ng update @angular/core @angular/cli`.
- **OneDrive.** This project lives inside a OneDrive folder, which tries to sync
  `node_modules` — tens of thousands of files. That causes slow builds and
  occasional file-lock errors. The fix is excluding `node_modules` from sync, or
  moving the project outside OneDrive.
