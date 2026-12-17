import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Api } from './api.service';
import { Account } from './api.types';
import { Session } from './session.service';

const CURRENT = 'proexpense.account';

/** The accounts the user belongs to and the one in use. */
@Injectable({ providedIn: 'root' })
export class Workspace {
  private api = inject(Api);
  private session = inject(Session);

  readonly accounts = signal<Account[]>([]);
  readonly loaded = signal(false);
  readonly currentId = signal<string | null>(localStorage.getItem(CURRENT));
  readonly current = computed(() => this.accounts().find(a => a.id === this.currentId()) ?? this.accounts()[0] ?? null);
  readonly isOwner = computed(() => this.current()?.ownerId === this.session.user()?.id);

  constructor() {
    effect(() => { const id = this.current()?.id; if (id) localStorage.setItem(CURRENT, id); });
  }

  async load() {
    const me = this.session.user();
    if (!me) return;
    this.accounts.set(await this.api.accounts.byUser(me.id));
    this.loaded.set(true);
  }

  select(id: string) { this.currentId.set(id); }
  roleIn(a: Account) { return a.ownerId === this.session.user()?.id ? 'Owner' : 'Member'; }
}
