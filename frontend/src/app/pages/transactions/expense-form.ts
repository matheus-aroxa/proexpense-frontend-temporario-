import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AccountData } from '../../core/account-data.service';
import { Api } from '../../core/api.service';
import { Card, Expense, PaymentMethod } from '../../core/api.types';
import { readError } from '../../core/errors';
import { brl, today } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';

/** New and edit expense. Installments are credit only and monthly (F-24 to F-28). Repeat is not ready. */
@Component({
  selector: 'pe-expense-form',
  imports: [FormsModule, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expense-form.html',
  styleUrl: './expense-form.scss',
})
export class ExpenseForm {
  private api = inject(Api);
  private router = inject(Router);
  private session = inject(Session);
  readonly data = inject(AccountData);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  readonly brl = brl;

  /** Route param when editing. */
  readonly id = input<string>();
  readonly editing = computed(() => !!this.id());
  readonly original = signal<Expense | null>(null);

  name = '';
  amount: number | null = null;
  date = today();
  description = '';
  cardId = '';
  categoryId = '';
  readonly method = signal<PaymentMethod>('DEBIT');
  readonly installments = signal(false);
  installmentsNumber = 2;

  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly fields = signal<Record<string, string>>({});

  readonly activeCards = computed(() => this.data.cards().filter(c => c.isActive || c.id === this.original()?.cardId));
  readonly activeCategories = computed(() => this.data.categories().filter(c => c.isActive || c.id === this.original()?.categoryId));
  private readonly cardSig = signal('');
  readonly card = computed<Card | undefined>(() => this.data.cardById().get(this.cardSig()));
  readonly methods = computed<PaymentMethod[]>(() => {
    const pm = this.card()?.paymentMethod;
    return pm === 'DEBIT' ? ['DEBIT'] : pm === 'CREDIT' ? ['CREDIT'] : ['DEBIT', 'CREDIT'];
  });
  readonly perInstallment = computed(() => 0);

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) this.api.expenses.get(id).then(e => this.fill(e)).catch(err => this.error.set(readError(err).message));
    });
    effect(() => {
      if (!this.editing() && !this.cardSig() && this.activeCards().length) this.pickCard(this.activeCards()[0].id);
    });
  }

  private fill(e: Expense) {
    this.original.set(e);
    this.name = e.name; this.amount = e.amount; this.date = e.expenseDate; this.description = e.description ?? '';
    this.categoryId = e.categoryId ?? '';
    this.cardId = e.cardId; this.cardSig.set(e.cardId);
    this.method.set(e.paymentMethod);
  }

  pickCard(id: string) {
    this.cardId = id;
    this.cardSig.set(id);
    if (!this.methods().includes(this.method())) this.method.set(this.methods()[0]);
    if (this.method() !== 'CREDIT') this.installments.set(false);
  }

  setMethod(m: PaymentMethod) {
    this.method.set(m);
    if (m !== 'CREDIT') this.installments.set(false);
  }

  each() { return this.amount && this.installmentsNumber > 1 ? this.amount / this.installmentsNumber : 0; }

  async save() {
    const f: Record<string, string> = {};
    if (!this.name.trim()) f['name'] = 'Enter a name.';
    if (!this.amount || this.amount <= 0) f['amount'] = 'Enter an amount greater than zero.';
    if (!this.date) f['expenseDate'] = 'Choose a date.';
    if (!this.cardId) f['cardId'] = 'Choose a card.';
    if (this.installments() && (!this.installmentsNumber || this.installmentsNumber < 2 || this.installmentsNumber > 120)) f['installmentsNumber'] = 'Use from 2 to 120 installments.';
    this.fields.set(f);
    this.error.set(null);
    if (Object.keys(f).length) { this.error.set(`Fix ${Object.keys(f).length} ${Object.keys(f).length === 1 ? 'field' : 'fields'} to save.`); return; }

    const common = {
      name: this.name.trim(), description: this.description.trim() || null, amount: Number(this.amount),
      paymentMethod: this.method(), expenseDate: this.date, categoryId: this.categoryId || null, cardId: this.cardId,
    };
    this.busy.set(true);
    try {
      const id = this.id();
      if (id) {
        await this.api.expenses.update(id, common);
      } else {
        await this.api.expenses.create({
          ...common, ownerId: this.session.user()!.id, accountId: this.ws.current()!.id,
          isInInstallments: this.installments(), installmentsNumber: this.installments() ? Number(this.installmentsNumber) : 1,
        });
      }
      await this.data.load();
      this.ui.say(`${common.name} saved.`);
      this.router.navigateByUrl('/transactions');
    } catch (e) {
      const err = readError(e);
      this.fields.set(err.fields);
      this.error.set(err.message);
    } finally {
      this.busy.set(false);
    }
  }
}
