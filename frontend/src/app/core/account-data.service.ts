import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Api } from './api.service';
import { AccountMember, Card, Category, Expense } from './api.types';
import { readError } from './errors';
import { Workspace } from './workspace.service';

/** Cards, categories, expenses and members of the account in use. Reloads when the account changes. */
@Injectable({ providedIn: 'root' })
export class AccountData {
  private api = inject(Api);
  private ws = inject(Workspace);

  readonly cards = signal<Card[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly expenses = signal<Expense[]>([]);
  readonly members = signal<AccountMember[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly cardById = computed(() => new Map(this.cards().map(c => [c.id, c])));
  readonly categoryById = computed(() => new Map(this.categories().map(c => [c.id, c])));
  readonly memberById = computed(() => new Map(this.members().map(m => [m.userId, m])));
  readonly sortedExpenses = computed(() =>
    [...this.expenses()].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate) || a.name.localeCompare(b.name)));

  constructor() {
    effect(() => { const id = this.ws.current()?.id; if (id) this.load(id); else this.clear(); });
  }

  private clear() { this.cards.set([]); this.categories.set([]); this.expenses.set([]); this.members.set([]); }

  async load(accountId = this.ws.current()?.id) {
    if (!accountId) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      const [cards, cats, exps, mems] = await Promise.all([
        this.api.cards.byAccount(accountId), this.api.categories.byAccount(accountId),
        this.api.expenses.list(), this.api.accounts.activeMembers(accountId).catch(() => [] as AccountMember[]),
      ]);
      if (this.ws.current()?.id !== accountId) return;
      this.cards.set(cards);
      this.categories.set(cats);
      this.expenses.set(exps.filter(e => e.accountId === accountId));
      this.members.set(mems);
    } catch (e) {
      this.error.set(readError(e).message);
    } finally {
      this.loading.set(false);
    }
  }
}
