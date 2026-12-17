import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountData } from '../../core/account-data.service';
import { brl, monthLabel, shortDate, today } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';
import { Tile } from '../../shared/tile';

/** Home: this month's spending from the expenses the backend has. Balance and invoices open the not-ready popup. */
@Component({
  selector: 'pe-dashboard',
  imports: [RouterLink, Icon, Tile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  readonly data = inject(AccountData);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  readonly session = inject(Session);
  readonly brl = brl; readonly shortDate = shortDate;

  readonly month = today().slice(0, 7);
  readonly monthName = monthLabel(this.month).split(' ')[0];
  readonly firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  readonly thisMonth = computed(() => this.data.expenses().filter(e => e.expenseDate.startsWith(this.month)));
  readonly spent = computed(() => this.thisMonth().reduce((s, e) => s + e.amount, 0));
  readonly credit = computed(() => this.thisMonth().filter(e => e.paymentMethod === 'CREDIT').reduce((s, e) => s + e.amount, 0));
  readonly debit = computed(() => this.spent() - this.credit());
  readonly recent = computed(() => this.data.sortedExpenses().slice(0, 6));
  readonly byCategory = computed(() => {
    const map = new Map<string, number>();
    for (const e of this.thisMonth()) {
      const name = e.categoryId ? this.data.categoryById().get(e.categoryId)?.name ?? 'Category' : 'No category';
      map.set(name, (map.get(name) ?? 0) + e.amount);
    }
    const rows = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = rows[0]?.[1] ?? 1;
    return rows.map(([name, value]) => ({ name, value, pct: Math.round((value / max) * 100) }));
  });
  readonly cards = computed(() => this.data.cards().filter(c => c.isActive));
  readonly hello = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; })();
}
