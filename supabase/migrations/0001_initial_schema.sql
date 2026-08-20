-- =============================================================================
-- 0001_initial_schema.sql
--
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.
--
-- Three tables:
--   titles        - cached metadata from AniList or TMDB. Shared, unowned.
--   services      - where you watch things. Yours. Grows as you type new ones.
--   watch_entries - your progress on a title. Yours. This is the important one.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- titles: a cached copy of what an external API knows about a show.
--
-- Deliberately has NO user_id. One row per show, for everybody. When you later
-- add a friend, you both point at this same row instead of storing the cover
-- image twice.
--
-- This table gets overwritten whenever we re-sync from the source API. That is
-- exactly why your progress does not live here.
-- -----------------------------------------------------------------------------
create table public.titles (
  id            uuid primary key default gen_random_uuid(),

  -- WHICH API this row came from. Not hardcoded to one provider:
  --   anilist - anime. No key, browser-callable, best season/episode data.
  --   tvmaze  - Western TV. No key, browser-callable, full episode lists.
  --   tmdb    - movies. Needs a key and therefore an Edge Function, so it is
  --             last. Listed here now so adding it later is not a migration.
  source        text not null check (source in ('anilist', 'tvmaze', 'tmdb')),

  -- That API's own numeric id for the show.
  source_id     integer not null,

  -- What you would call it. `format` below holds the finer detail.
  kind          text not null check (kind in ('anime', 'tv', 'movie')),

  -- AniList: TV, TV_SHORT, MOVIE, OVA, ONA, SPECIAL, MUSIC.
  -- Lets you tell a 12-episode TV series from a one-off OVA, which matters when
  -- deciding whether "season" means anything for this title.
  format        text,

  -- Display title. For anime this is usually the romaji name.
  title         text not null,

  -- Anime is known by several names and you will want to search all of them.
  -- AniList returns romaji, english, and native separately; TMDB fills only
  -- title_english (if anything). Both nullable -- plenty of shows lack one.
  title_english text,
  title_native  text,

  overview      text,

  -- FULL URLs, not partial paths.
  --
  -- TMDB returns fragments like '/abc.jpg' that you prefix with an image base
  -- URL; AniList returns complete URLs. Storing the finished URL means the app
  -- never has to ask "which source was this, and what prefix does it need?".
  -- The sync code resolves that once, at write time.
  poster_url    text,
  banner_url    text,

  -- Total episodes across the whole title. AniList gives this directly and it
  -- is the number you actually want for anime. Null for movies, and null for
  -- currently-airing shows where nobody knows the final count yet.
  episode_count integer check (episode_count > 0),

  -- Only meaningful for TMDB-style shows that are genuinely organised into
  -- seasons. Anime usually leaves this null -- see the note on watch_entries.
  season_count  integer check (season_count > 0),

  release_date  date,

  -- When we last pulled this from the source, so a refresh can find stale rows.
  synced_at     timestamptz not null default now(),

  -- One row per show per source.
  --
  -- `kind` is in here because TMDB numbers movies and TV shows in separate
  -- sequences: TMDB movie 1399 and TMDB tv 1399 are different things. AniList
  -- and TVmaze ids are already unique on their own, so including kind costs
  -- nothing there.
  --
  -- Note this permits the same show twice under two sources -- a series could
  -- exist as both an anilist and a tvmaze row. That is acceptable: you pick one
  -- when you add it, and de-duplicating across providers by title is a guessing
  -- game not worth playing.
  unique (source, kind, source_id)
);


-- -----------------------------------------------------------------------------
-- services: Crunchyroll, Netflix, or some random site you found.
--
-- Nothing is pre-seeded. You type a name and optionally a URL once, and from
-- then on it is in your dropdown. base_url is the site's home page; the link
-- to a *specific* show goes on watch_entries.watch_url instead.
-- -----------------------------------------------------------------------------
create table public.services (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,

  name       text not null,
  base_url   text,

  created_at timestamptz not null default now()
);

-- Stops you ending up with 'Crunchyroll', 'crunchyroll', and 'CrunchyRoll' as
-- three separate dropdown entries. lower() in the index means the uniqueness
-- check ignores capitalisation, while the name column keeps whatever you typed.
create unique index services_user_name_key
  on public.services (user_id, lower(name));


-- -----------------------------------------------------------------------------
-- watch_entries: your progress. The heart of the app.
--
-- One row per (you, title). Updating your position is an UPDATE of this row --
-- it never touches titles, which is the whole point of splitting them.
-- -----------------------------------------------------------------------------
create table public.watch_entries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,

  -- on delete cascade: if a title is ever removed, your entry goes with it.
  title_id         uuid not null references public.titles (id)   on delete cascade,

  -- on delete set null: deleting a service must NOT delete your progress. It
  -- just forgets where you were watching it. Choosing between cascade and
  -- set null per foreign key is worth thinking about every single time.
  service_id       uuid          references public.services (id) on delete set null,

  -- The deep link to this specific show on that service.
  watch_url        text,

  status           text not null default 'watching'
                   check (status in ('watching', 'completed', 'plan_to_watch', 'on_hold', 'dropped')),

  -- Where you left off.
  --
  -- `season` is nullable ON PURPOSE. Anime is normally numbered absolutely --
  -- "episode 47", not "season 3 episode 11" -- and split cours are often listed
  -- as separate titles entirely. So for anime you leave season null and just
  -- use episode. For a TMDB show organised into real seasons, fill both.
  season           integer check (season  >= 0),
  episode          integer check (episode >= 0),

  -- Timestamp *inside* the episode, in seconds. Integer seconds rather than a
  -- time or interval type because that is what a <video> element's currentTime
  -- gives you, and it is trivial to format as 12:34 in the UI.
  position_seconds integer not null default 0 check (position_seconds >= 0),

  -- Length of the episode you are on, so you can render a progress bar without
  -- another API call.
  runtime_seconds  integer check (runtime_seconds > 0),

  rating           smallint check (rating between 1 and 10),
  notes            text,

  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  -- You can only have one progress entry per show. This is what lets the app
  -- "upsert" (insert or update in one call) instead of checking first.
  unique (user_id, title_id)
);

-- The query your home page will run is "my entries, most recently touched
-- first". This index makes that fast without scanning every row.
create index watch_entries_user_updated_idx
  on public.watch_entries (user_id, updated_at desc);


-- -----------------------------------------------------------------------------
-- Keep updated_at honest.
--
-- Without this, updated_at only reflects whatever the client bothered to send.
-- A trigger means the database stamps it on every UPDATE, no matter who did it.
-- -----------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

create trigger watch_entries_set_updated_at
  before update on public.watch_entries
  for each row execute function public.set_updated_at();


-- =============================================================================
-- Row Level Security
--
-- Until RLS is enabled, the anon key that ships in your JavaScript bundle can
-- read and write every row in these tables. Enabling it flips the default to
-- "deny everything", and the policies below open up only what should be open.
--
-- (select auth.uid()) is the id of the logged-in user, read from their JWT.
-- The select wrapper is a Supabase performance nicety: Postgres evaluates it
-- once per query rather than once per row.
-- =============================================================================

alter table public.titles        enable row level security;
alter table public.services      enable row level security;
alter table public.watch_entries enable row level security;


-- titles is a shared cache: any logged-in user may read it, and may add a title
-- they just looked up. Nobody can edit or delete it from the app -- refreshing
-- metadata is the job of a server-side function using the service_role key,
-- which bypasses RLS entirely.
create policy "titles are readable by authenticated users"
  on public.titles for select
  to authenticated
  using (true);

create policy "authenticated users can cache new titles"
  on public.titles for insert
  to authenticated
  with check (true);


-- services and watch_entries are private. One policy per table covering all
-- four operations: you may touch a row only if its user_id is you.
--
-- using       = the visibility filter (which existing rows you may see/change).
-- with check  = validation on rows you write, which is what stops you inserting
--               a row stamped with someone else's user_id.
create policy "users manage their own services"
  on public.services for all
  to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "users manage their own watch entries"
  on public.watch_entries for all
  to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
