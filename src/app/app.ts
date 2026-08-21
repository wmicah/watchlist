import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Supabase } from './core/supabase/supabase';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  // `protected` rather than `private`: the template needs to read this, and
  // Angular templates can see protected members but not private ones. Using
  // protected instead of public keeps it out of the component's public API,
  // so nothing outside can reach in and grab it.
  protected readonly supabase = inject(Supabase);

  signOut(): void {
    // `void` in front of a promise says "I am deliberately not awaiting this".
    // Without it, linters flag the floating promise. We do not need to wait:
    // onAuthStateChange fires when it completes and the template updates itself.
    void this.supabase.client.auth.signOut();
  }
}
