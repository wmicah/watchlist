import { Injectable, signal, computed } from '@angular/core';
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';

/**
 * The single Supabase connection for the whole app.
 *
 * `providedIn: 'root'` means Angular creates exactly ONE instance of this class
 * for the entire application, the first time something asks for it, and hands
 * that same instance to everyone afterwards. That matters here: creating two
 * Supabase clients would mean two competing auth listeners and two token
 * refresh timers fighting over the same localStorage entry.
 *
 * You get hold of it in a component with:
 *   private readonly supabase = inject(Supabase);
 */
@Injectable({ providedIn: 'root' })
export class Supabase {
  /**
   * The raw supabase-js client. Every query, auth call, and storage upload
   * goes through this object, e.g. `this.supabase.client.from('shows').select()`.
   *
   * `readonly` stops anyone reassigning it later; it does not freeze the
   * object itself, just the reference.
   */
  readonly client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseAnonKey,
  );

  /**
   * Private writable signal holding the current auth session (or null when
   * signed out). A signal is Angular's reactive container: read it by calling
   * it like a function — `this.session()` — and any template or `computed`
   * that reads it re-runs automatically when it changes. This app is
   * "zoneless", which means signals are how the UI knows to update.
   *
   * The `#` naming isn't used here; instead the pattern is: a private
   * writable signal + a public read-only view, so nothing outside this class
   * can call `.set()` on it.
   */
  private readonly _session = signal<Session | null>(null);

  /** Read-only view of the session for the rest of the app. */
  readonly session = this._session.asReadonly();

  /** The signed-in user, or null. Recomputes only when `_session` changes. */
  readonly user = computed(() => this._session()?.user ?? null);

  /** Convenience flag for `@if (supabase.isSignedIn()) { ... }` in templates. */
  readonly isSignedIn = computed(() => this._session() !== null);

  /**
   * False until the FIRST session check finishes. Use it in templates to avoid
   * flashing a "signed out" header for a few milliseconds on every page load:
   *
   *   @if (supabase.sessionLoaded()) { ...real UI... }
   */
  private readonly _sessionLoaded = signal(false);
  readonly sessionLoaded = this._sessionLoaded.asReadonly();

  /**
   * Resolves once the initial session check is done. Route guards MUST await
   * this before deciding anything.
   *
   * Why: getSession() reads localStorage asynchronously, so immediately after a
   * page refresh `session()` is still null even for a signed-in user. A guard
   * that checks isSignedIn() without waiting will bounce you to the login page
   * on every single refresh -- a bug that never reproduces while clicking
   * around the app, only on reload.
   *
   * The promise is created here rather than in the constructor so that
   * `resolveReady` is assigned before any consumer can reach it. Class field
   * initialisers run top to bottom, before the constructor body.
   */
  private resolveReady!: () => void;
  readonly ready: Promise<void> = new Promise((resolve) => {
    this.resolveReady = resolve;
  });

  constructor() {
    // supabase-js persists the session in localStorage, so on a page refresh
    // there may already be a valid one -- but reading it is asynchronous.
    void this.client.auth.getSession().then(({ data }) => {
      this._session.set(data.session);
      this._sessionLoaded.set(true);
      this.resolveReady();
    });

    // Fires on sign-in, sign-out, and every silent token refresh. This is what
    // keeps `session()` truthful for the lifetime of the tab.
    this.client.auth.onAuthStateChange((_event, session) => {
      this._session.set(session);
    });
  }
}
