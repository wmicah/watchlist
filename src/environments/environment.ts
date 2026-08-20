/**
 * PRODUCTION environment.
 *
 * Angular swaps this file in for `environment.development.ts` when you run a
 * production build (`ng build`). That swap is configured in `angular.json`
 * under `configurations.production.fileReplacements` — go read it, it's four
 * lines and it's the whole trick.
 *
 * IMPORTANT: everything in here is compiled into the JavaScript bundle that
 * gets shipped to the browser. Anyone can read it with View Source. That is
 * fine for the Supabase *anon* key — it is designed to be public, and your
 * data is protected by Row Level Security policies in the database, not by
 * hiding this string. It is NOT fine for a Supabase *service_role* key or a
 * TMDB key. Never put those here.
 */
export const environment = {
  production: true,

  /** Project URL from Supabase → Project Settings → Data API. */
  supabaseUrl: '',

  /** The `anon` / `publishable` key from the same page. Public by design. */
  supabaseAnonKey: '',
};
