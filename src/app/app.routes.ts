import { Routes } from '@angular/router';
import { authGuard } from './core/auth-guard';

export const routes: Routes = [
  {
    path: 'sign-in',

    // loadComponent LAZY-loads: this component is split into its own JavaScript
    // file and only downloaded when someone actually visits /sign-in. Compare
    // with `component: SignIn`, which would bundle it into the initial download
    // that every visitor pays for.
    //
    // For one small form it makes no measurable difference. It matters once you
    // have a dozen feature pages, and it costs nothing to do it right from the
    // start. Watch the build output: each lazy route becomes its own chunk.
    loadComponent: () => import('./features/auth/sign-in/sign-in').then((m) => m.SignIn),
  },
  {
    path: 'sign-up',
    loadComponent: () => import('./features/auth/sign-up/sign-up').then((m) => m.SignUp)
  },

  {
    // The empty path is the root URL: what you get at http://localhost:4200/
    //
    // This RENDERS a component now instead of redirecting. That is the whole
    // difference between "the site starts at /sign-in" and "the site starts at
    // a landing page" -- redirectTo sends the browser somewhere else and
    // changes the URL, loadComponent draws something here and leaves / alone.
    //
    // `pathMatch: 'full'` means "only when the WHOLE url is empty". It matters
    // most on redirect routes, where a prefix match on '' would catch every URL
    // and loop forever. Keeping it here is the safe habit.
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing/landing').then((m) => m.Landing),
  },
  {
    path: 'watchlist',
    loadComponent: () => import('./features/watchlist/watchlist/watchlist').then((m) => m.Watchlist),
    canActivate: [authGuard]
  },

  {
    // '**' is the catch-all and MUST be last -- the router takes the first
    // match, so anything after this would be unreachable. Without it, a typo'd
    // URL logs an error and renders a blank page.
    path: '**',
    redirectTo: '',
  },
];
