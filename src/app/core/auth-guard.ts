import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Supabase } from './supabase/supabase';


  // Runs before the router activates a protected route.
export const authGuard: CanActivateFn = async() => {
  const supabase = inject(Supabase);
  const router = inject(Router);
  // Waits for the initial session check, then allows the navigation
  await supabase.ready;
  // or redirects to /sign-in.
  return supabase.isSignedIn() ? true : router.createUrlTree(['/sign-in']);


};
