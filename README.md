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

## Before it will connect to anything

Both files below start with empty strings. Fill them in:

- `src/environments/environment.development.ts` — used by `npm start`
- `src/environments/environment.ts` — used by `npm run build`

Get the values from your Supabase dashboard → **Project Settings → Data API**:

- `supabaseUrl` → the Project URL
- `supabaseAnonKey` → the `anon` / `publishable` key

The anon key is **safe to commit**. It is designed to be shipped to browsers.
What actually protects your data is Row Level Security (RLS) policies on the
tables — not secrecy of this key. If RLS is off, the anon key is a skeleton key
to your whole database, so RLS goes on before any real data does.

The `service_role` key is the opposite: it bypasses RLS entirely. It must never
appear anywhere in `src/`.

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
