import { Component, inject, signal, OnInit } from '@angular/core';
import { Supabase } from '../../../core/supabase/supabase';

@Component({
  selector: 'app-watchlist',
  imports: [],
  templateUrl: './watchlist.html',
  styleUrl: './watchlist.scss',
})
export class Watchlist implements OnInit {
private readonly supabase = inject(Supabase);
readonly entries = signal<any[]>([]);
readonly loading = signal(true);
readonly errorMessage = signal<string | null>(null);


async ngOnInit(): Promise<void> {
const { data, error } = await this.supabase.client
  .from('watch_entries')
  .select('*, titles(*)');

  console.log('watchlist rows:', data, 'error: ', error);

  this.loading.set(false);

  if (error) {
    this.errorMessage.set(error.message);
    return;
  }
  this.entries.set(data);
}

}

