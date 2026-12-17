import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountData } from '../../core/account-data.service';
import { Api } from '../../core/api.service';
import { Card, CardPaymentMethod } from '../../core/api.types';
import { readError } from '../../core/errors';
import { brl } from '../../core/format';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';

/** Cards of the account (F-13 to F-16). Only the owner adds and edits. Holder is always the account owner. */
@Component({
  selector: 'pe-cards',
  imports: [FormsModule, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cards.html',
  styleUrl: './cards.scss',
})
export class Cards {
  readonly data = inject(AccountData);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  private api = inject(Api);
  readonly brl = brl;

  readonly editing = signal<Card | 'new' | null>(null);
  name = '';
  limit: number | null = null;
  readonly accepts = signal<CardPaymentMethod | null>(null);
  readonly active = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly fields = signal<Record<string, string>>({});

  readonly sorted = computed(() => [...this.data.cards()].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name)));
  readonly holder = computed(() => {
    const owner = this.ws.current()?.ownerId;
    return this.data.memberById().get(owner ?? '')?.name ?? 'Account owner';
  });
  readonly credit = computed(() => this.accepts() === 'CREDIT' || this.accepts() === 'BOTH');
  readonly selectedId = computed(() => { const e = this.editing(); return e && e !== 'new' ? e.id : null; });

  kinds(c: Card) { return c.paymentMethod === 'BOTH' ? ['Debit', 'Credit'] : [c.paymentMethod === 'DEBIT' ? 'Debit' : 'Credit']; }

  startNew() { this.editing.set('new'); this.name = ''; this.limit = null; this.accepts.set(null); this.active.set(true); this.reset(); }
  startEdit(c: Card) {
    if (!this.ws.isOwner()) return;
    this.editing.set(c); this.name = c.name; this.limit = c.limit; this.accepts.set(c.paymentMethod); this.active.set(c.isActive); this.reset();
  }
  close() { this.editing.set(null); }
  private reset() { this.error.set(null); this.fields.set({}); }

  async save() {
    const f: Record<string, string> = {};
    if (!this.name.trim()) f['name'] = 'Enter a name.';
    if (!this.accepts()) f['paymentMethod'] = 'Choose what the card accepts.';
    if (this.credit() && (this.limit === null || this.limit === undefined || this.limit < 0)) f['limit'] = 'Enter a limit.';
    this.fields.set(f);
    this.error.set(Object.keys(f).length ? `Fix ${Object.keys(f).length} ${Object.keys(f).length === 1 ? 'field' : 'fields'} to save this card.` : null);
    if (Object.keys(f).length) return;
    const limit = this.credit() ? Number(this.limit) : null;
    const target = this.editing();
    this.busy.set(true);
    try {
      if (target === 'new') {
        const acc = this.ws.current()!;
        await this.api.cards.create({ name: this.name.trim(), paymentMethod: this.accepts()!, limit, ownerId: acc.ownerId, accountId: acc.id });
      } else if (target) {
        await this.api.cards.update(target.id, { name: this.name.trim(), paymentMethod: this.accepts()!, limit, isActive: this.active() });
      }
      await this.data.load();
      this.ui.say(`${this.name.trim()} saved.`);
      this.close();
    } catch (e) {
      const err = readError(e);
      this.fields.set(err.fields);
      this.error.set(err.message);
    } finally {
      this.busy.set(false);
    }
  }
}
