import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Supabase } from '../../../core/supabase/supabase';

@Component({
  selector: 'app-sign-in',

  // Every directive a template uses must be listed here. ReactiveFormsModule is
  // what makes [formGroup] and formControlName work in sign-in.html. Leave it
  // out and Angular throws "Can't bind to 'formGroup'" -- which is the single
  // most common Angular error there is, and always means "check imports".
  imports: [ReactiveFormsModule],

  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
})
export class SignIn {
  // ---------------------------------------------------------------------------
  // Dependencies.
  //
  // inject() is the modern replacement for constructor parameters. Angular
  // looks up each of these and hands you the app-wide instance -- the SAME
  // Supabase object every other component gets, because it is providedIn:'root'.
  //
  // `private` = the template cannot see it. `readonly` = it cannot be
  // reassigned. Both are habits worth keeping.
  // ---------------------------------------------------------------------------
  private readonly supabase = inject(Supabase);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  // ---------------------------------------------------------------------------
  // The form.
  //
  // This is Angular's "reactive forms" style: the form is defined here in
  // TypeScript, and the template binds to it by name. The alternative
  // (template-driven, with [(ngModel)]) puts the definition in the HTML instead.
  // Reactive is what production Angular codebases use, because validation lives
  // in code where you can test it.
  //
  // `fb.nonNullable` means these controls are typed `string` rather than
  // `string | null`. Without it, form.value.email is possibly-null and
  // TypeScript makes you check it on every single use.
  //
  // Each control is [initialValue, validators]. Validators run automatically on
  // every keystroke and set form.invalid for you -- you never call them.
  // ---------------------------------------------------------------------------
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  // ---------------------------------------------------------------------------
  // Component state, as signals.
  //
  // A signal is a value that tells Angular when it changes. This app is
  // "zoneless", so signals are the ONLY way the template knows to re-render.
  // Read one by calling it: busy(). Change one with .set().
  //
  // `busy` disables the buttons during the network call so you cannot submit
  // twice. `errorMessage` is null when there is nothing to show.
  // ---------------------------------------------------------------------------
  readonly busy = signal(false);
  readonly errorMessage = signal<string | null>(null);

  /**
   * Handles both buttons. Passing the mode in as an argument beats writing two
   * near-identical methods, since only one line differs between them.
   */
  async submit(mode: 'sign-in' | 'sign-up'): Promise<void> {
    // Validators already ran; this just checks the result. markAllAsTouched()
    // flips every control to "touched" so the template starts showing errors --
    // without it, a user who clicks submit without typing anything sees nothing
    // happen at all.
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.errorMessage.set(null);

    // getRawValue() returns plain { email, password } strings.
    const { email, password } = this.form.getRawValue();

    // THE IMPORTANT BIT.
    //
    // supabase-js does NOT throw on failure. A wrong password is not an
    // exception -- it is a normal return value with `error` filled in. So
    // try/catch will not save you here; you must read `error` yourself.
    // Ignoring it is the classic cause of "I click the button and nothing
    // happens, with no console output".
    const { error } =
      mode === 'sign-in'
        ? await this.supabase.client.auth.signInWithPassword({ email, password })
        : await this.supabase.client.auth.signUp({ email, password });

    this.busy.set(false);

    if (error) {
      this.errorMessage.set(error.message);
      return;
    }

    // No need to store the session anywhere. The Supabase service is subscribed
    // to onAuthStateChange, so supabase.session() has already updated by now and
    // every template reading it has re-rendered. Just leave.
    await this.router.navigateByUrl('/watchlist');
  }
}
