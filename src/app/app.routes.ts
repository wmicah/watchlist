import { Routes } from '@angular/router';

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
    // The empty path is the root URL. `pathMatch: 'full'` means "only when the
    // WHOLE url is empty" -- without it, '' matches the start of every route
    // and redirects everything, including /sign-in, into an infinite loop.
    //
    // TEMPORARY: this points at sign-in only because there is no home page yet.
    // When you build the watchlist page, this is the line you change.
    path: '',
    pathMatch: 'full',
    redirectTo: 'sign-in',
  },

  {
    // '**' is the catch-all and MUST be last -- the router takes the first
    // match, so anything after this would be unreachable. Without it, a typo'd
    // URL logs an error and renders a blank page.
    path: '**',
    redirectTo: '',
  },
];
