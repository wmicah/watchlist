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

Other commands:

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with hot reload |
| `npm run build` | Production build into `dist/watchlist/browser` |
| `npm test` | Run unit tests (Vitest) |
| `npx ng generate component features/shows/show-list` | Scaffold a new component |

---

## Configuration

Copy  to  and fill it in. Values come from the Supabase
dashboard under **Project Settings -> Data API**.

\
Angular cannot read  at runtime -- it compiles to static files with no
server behind them, so config has to be baked in at build time.
 does that, writing  from
your . It runs automatically before , , and  via
npm's  hooks, so you never invoke it by hand.

Those generated files are gitignored.  is too. Only  is
committed.

**On Vercel** there is no  file, so set the same two variables under
Project Settings -> Environment Variables. The script prefers real environment
variables over the file, so the identical code path works in both places.

### Which keys are safe where

| Key | Safe in ? | Shipped to the browser? |
| --- | --- | --- |
|  | yes | yes -- public by design, RLS is the real protection |
|  | yes | **no** -- the generator ignores it; it belongs in an Edge Function |
|  key | **never** | never -- it bypasses RLS entirely |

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
    shared/               # dumb reusable components, pipes, directives
    app.ts                # root component (the shell)
    app.html              # shell markup — header + <router-outlet />
    app.routes.ts         # URL → component map (currently empty)
    app.config.ts         # app-wide providers (router, http, etc.)
  environments/           # per-build config, swapped via angular.json
  styles.scss             # global styles + CSS variables
supabase/
  migrations/             # .sql files defining tables and RLS policies
```

---

## Deploying to Vercel

`vercel.json` is already configured — build command, output directory, and the
SPA rewrite that sends every unknown URL to `index.html` so Angular's router
can handle it (without that, refreshing on `/shows/42` returns a 404).

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Deploy. No extra settings needed.

---

## Notes / gotchas

- **Node version.** Angular 22 needs Node ≥ 24.15 and you're on 24.12, so this
  is pinned to Angular 21. To upgrade later: update Node, then run
  `npx ng update @angular/core @angular/cli`.
- **OneDrive.** This project lives inside a OneDrive folder. OneDrive tries to
  sync `node_modules` (tens of thousands of files), which causes slow builds and
  occasional file-lock errors. If builds start acting strange, right-click the
  `watchlist` folder → *Always keep on this device* is not the fix — excluding
  `node_modules` from sync, or moving the project outside OneDrive, is.
- **TMDB API keys.** Poster art and episode data will come from TMDB. A TMDB key
  must **not** go in `src/environments/` — anything there ships to the browser.
  It needs to live in a Supabase Edge Function that the app calls instead.
