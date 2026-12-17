import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/api.service';
import { Account, AccountMember } from '../../core/api.types';
import { readError } from '../../core/errors';
import { initials } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';
import { Tile } from '../../shared/tile';

interface Role { name: string; about: string; can: string[]; }

/** Accounts and members (F-06 to F-12). Roles, rename, delete and leave are not ready in the backend. */
@Component({
  selector: 'pe-accounts',
  imports: [FormsModule, Icon, Tile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accounts.html',
  styleUrl: './accounts.scss',
})
export class Accounts {
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  readonly session = inject(Session);
  private api = inject(Api);
  readonly initials = initials;

  readonly viewId = signal<string | null>(null);
  readonly view = computed(() => this.ws.accounts().find(a => a.id === this.viewId()) ?? this.ws.current());
  readonly members = signal<AccountMember[]>([]);
  readonly loadingMembers = signal(false);
  readonly owner = computed(() => this.view()?.ownerId === this.session.user()?.id);
  readonly detailOpen = signal(false);

  email = '';
  readonly addBusy = signal(false);
  readonly addError = signal<string | null>(null);
  readonly confirm = signal<AccountMember | null>(null);
  readonly busy = signal(false);

  readonly creating = signal(false);
  newName = '';
  readonly createError = signal<string | null>(null);

  readonly roles: Role[] = [
    { name: 'Owner', about: 'The person who created the account. Only one, and can’t be deactivated.', can: ['Sees everything', 'Registers expenses, income and payments', 'Edits and deletes anything', 'Creates and edits categories', 'Adds and edits cards', 'Manages members and roles'] },
    { name: 'Editor', about: 'For people who share the spending with you.', can: ['Sees everything', 'Registers expenses, income and payments', 'Edits and deletes only what they registered', 'Creates and edits categories'] },
    { name: 'Viewer', about: 'For people who only follow along.', can: ['Sees everything', 'Asks for AI analyses'] },
  ];

  constructor() {
    effect(() => { const a = this.view(); if (a) this.loadMembers(a.id); });
  }

  async loadMembers(id: string) {
    this.loadingMembers.set(true);
    try { this.members.set(await this.api.accounts.activeMembers(id)); }
    catch { this.members.set([]); }
    finally { this.loadingMembers.set(false); }
  }

  open(a: Account) { this.viewId.set(a.id); this.detailOpen.set(true); this.addError.set(null); }
  roleOf(a: Account) { return a.ownerId === this.session.user()?.id ? 'Owner' : 'Member'; }
  isOwnerMember(m: AccountMember) { return m.userId === this.view()?.ownerId; }
  isMe(m: AccountMember) { return m.userId === this.session.user()?.id; }

  async add() {
    const a = this.view();
    const email = this.email.trim().toLowerCase();
    if (!a) return;
    if (!email) { this.addError.set('Enter an email.'); return; }
    this.addBusy.set(true);
    this.addError.set(null);
    try {
      const user = (await this.api.users.list()).find(u => u.email.toLowerCase() === email);
      if (!user) { this.addError.set('No ProExpense user has this email. Ask them to create an account first.'); return; }
      if (this.members().some(m => m.userId === user.id)) { this.addError.set(`${user.name} is already a member.`); return; }
      await this.api.accounts.addUser(a.id, user.id);
      await this.loadMembers(a.id);
      this.email = '';
      this.ui.say(`${user.name} added to ${a.name}.`);
    } catch (e) {
      this.addError.set(readError(e).message);
    } finally {
      this.addBusy.set(false);
    }
  }

  async deactivate(m: AccountMember) {
    const a = this.view();
    if (!a) return;
    this.busy.set(true);
    try {
      await this.api.accounts.deactivate(a.id, m.userId);
      await this.loadMembers(a.id);
      this.ui.say(`${m.name} deactivated.`);
      this.confirm.set(null);
    } catch (e) {
      this.ui.say(readError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  async create() {
    if (!this.newName.trim()) { this.createError.set('Enter a name.'); return; }
    this.busy.set(true);
    try {
      const a = await this.api.accounts.create(this.newName.trim(), this.session.user()!.id);
      await this.ws.load();
      this.viewId.set(a.id);
      this.ws.select(a.id);
      this.creating.set(false);
      this.newName = '';
      this.ui.say(`${a.name} created.`);
    } catch (e) {
      this.createError.set(readError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
