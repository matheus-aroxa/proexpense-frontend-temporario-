import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AccountData } from '../../core/account-data.service';
import { Api } from '../../core/api.service';
import { Category } from '../../core/api.types';
import { readError } from '../../core/errors';
import { brl, shortDate, today } from '../../core/format';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';
import { Tile } from '../../shared/tile';

/** Categories: list on the left, the chosen one on the right (F-18 to F-20). Budgets are not ready. */
@Component({
  selector: 'pe-categories',
  imports: [FormsModule, Icon, Tile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class Categories {
  readonly data = inject(AccountData);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  private api = inject(Api);
  readonly brl = brl; readonly shortDate = shortDate;

  readonly query = signal('');
  readonly selectedId = signal<string | null>(null);
  readonly mode = signal<'view' | 'edit' | 'new'>('view');
  name = '';
  readonly active = signal(true);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  readonly month = today().slice(0, 7);
  readonly list = computed(() => {
    const q = this.query().trim().toLowerCase();
    return [...this.data.categories()].filter(c => !q || c.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));
  });
  readonly selected = computed(() => this.data.categoryById().get(this.selectedId() ?? '') ?? (this.mode() === 'new' ? null : this.list()[0] ?? null));
  readonly entries = computed(() => { const c = this.selected(); return c ? this.data.sortedExpenses().filter(e => e.categoryId === c.id) : []; });
  readonly monthSpent = computed(() => this.entries().filter(e => e.expenseDate.startsWith(this.month)).reduce((s, e) => s + e.amount, 0));
  readonly detailOpen = signal(false);

  pick(c: Category) { this.selectedId.set(c.id); this.mode.set('view'); this.detailOpen.set(true); this.error.set(null); }
  startNew() { this.mode.set('new'); this.selectedId.set(null); this.name = ''; this.active.set(true); this.error.set(null); this.detailOpen.set(true); }
  startEdit(c: Category) { this.mode.set('edit'); this.name = c.name; this.active.set(c.isActive); this.error.set(null); }
  cancel() { this.mode.set('view'); this.error.set(null); if (!this.selectedId()) this.detailOpen.set(false); }

  async save() {
    if (!this.name.trim()) { this.error.set('Enter a name.'); return; }
    this.busy.set(true);
    this.error.set(null);
    try {
      if (this.mode() === 'new') {
        const c = await this.api.categories.create(this.name.trim(), this.ws.current()!.id);
        await this.data.load();
        this.selectedId.set(c.id);
      } else {
        const c = this.selected()!;
        await this.api.categories.update(c.id, this.name.trim(), this.active());
        await this.data.load();
      }
      this.ui.say(`${this.name.trim()} saved.`);
      this.mode.set('view');
    } catch (e) {
      const err = readError(e);
      this.error.set(err.status === 409 ? `There’s already a category named ${this.name.trim()} in this account.` : (err.fields['name'] ?? err.message));
    } finally {
      this.busy.set(false);
    }
  }
}
