import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AccountData } from '../../core/account-data.service';
import { Api } from '../../core/api.service';
import { Expense } from '../../core/api.types';
import { readError } from '../../core/errors';
import { brl, longDate, methodLabel, shortDate } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';
import { Tile } from '../../shared/tile';

/** Transactions: search, filter, details, delete (F-21 to F-28, F-56). Income and export are not ready. */
@Component({
  selector: 'pe-transactions',
  imports: [FormsModule, RouterLink, Icon, Tile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './transactions.html',
  styleUrl: './transactions.scss',
})
export class Transactions {
  readonly data = inject(AccountData);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  private api = inject(Api);
  private router = inject(Router);
  private session = inject(Session);
  readonly brl = brl; readonly shortDate = shortDate; readonly longDate = longDate; readonly methodLabel = methodLabel;

  readonly query = signal('');
  readonly categoryId = signal('');
  readonly month = signal('');
  readonly selected = signal<Expense | null>(null);
  readonly confirmDelete = signal(false);
  readonly busy = signal(false);
  readonly deleteError = signal<string | null>(null);

  readonly months = computed(() => [...new Set(this.data.expenses().map(e => e.expenseDate.slice(0, 7)))].sort().reverse());
  readonly rows = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.categoryId();
    const m = this.month();
    return this.data.sortedExpenses().filter(e =>
      (!q || e.name.toLowerCase().includes(q) || (e.description ?? '').toLowerCase().includes(q)) &&
      (!cat || (cat === 'none' ? !e.categoryId : e.categoryId === cat)) &&
      (!m || e.expenseDate.startsWith(m)));
  });
  readonly total = computed(() => this.rows().reduce((s, e) => s + e.amount, 0));
  readonly filtered = computed(() => !!(this.query() || this.categoryId() || this.month()));

  monthName(ym: string) { return new Date(ym + '-01T00:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  cardName(e: Expense) { return this.data.cardById().get(e.cardId)?.name ?? 'Card'; }
  categoryName(e: Expense) { return e.categoryId ? this.data.categoryById().get(e.categoryId)?.name ?? 'Category' : null; }
  who(e: Expense) {
    if (e.ownerId === this.session.user()?.id) return 'You';
    return this.data.memberById().get(e.ownerId)?.name ?? 'Another member';
  }
  installment(e: Expense) { return e.isInInstallments ? `Installment ${e.currentInstallment} of ${e.installmentsNumber}` : null; }
  sub(e: Expense) { return [this.installment(e), this.cardName(e)].filter(Boolean).join(', '); }
  canChange(e: Expense) { return this.ws.isOwner() || e.ownerId === this.session.user()?.id; }

  clear() { this.query.set(''); this.categoryId.set(''); this.month.set(''); }
  open(e: Expense) { this.selected.set(e); this.confirmDelete.set(false); this.deleteError.set(null); }
  close() { this.selected.set(null); this.confirmDelete.set(false); }
  edit(e: Expense) { this.router.navigate(['/transactions', e.id, 'edit']); }

  async remove(e: Expense) {
    this.busy.set(true);
    this.deleteError.set(null);
    try {
      await this.api.expenses.remove(e.id);
      this.data.expenses.update(list => list.filter(x => x.id !== e.id));
      this.close();
      this.ui.say(`${e.name} deleted.`);
    } catch (err) {
      this.deleteError.set(readError(err).message);
    } finally {
      this.busy.set(false);
    }
  }
}
