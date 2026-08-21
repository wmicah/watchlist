import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Supabase } from '../../../core/supabase/supabase';
import { RouterLink } from '@angular/router';


@Component({
  selector: 'app-sign-up',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.scss',
})
export class SignUp {
  private readonly supabase = inject(Supabase);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required,Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly busy = signal(false);
  readonly errorMessage = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.errorMessage.set(null);
    const{ email, password } = this.form.getRawValue();

    const { error } = await this.supabase.client.auth.signUp({ email, password });

    this.busy.set(false);
    if (error) {
      this.errorMessage.set(error.message);
      return;
    }


    await this.router.navigateByUrl('/watchlist')
  }

}
