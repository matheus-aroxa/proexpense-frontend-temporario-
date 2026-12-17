import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from '../core/session.service';
import { Ui } from '../core/ui.service';
import { Workspace } from '../core/workspace.service';
import { initials } from '../core/format';
import { Icon } from '../shared/icon';
import { Logo } from '../shared/logo';

interface NavItem { label: string; icon: string; link?: string; }

/** Sidebar on desktop, floating tab bar on the phone. Items without a backend open the not-ready popup. */
@Component({
  selector: 'pe-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  readonly session = inject(Session);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  private router = inject(Router);
  readonly initials = initials;
  readonly switcherOpen = signal(false);
  readonly addOpen = signal(false);

  readonly overview: NavItem[] = [
    { label: 'Dashboard', icon: 'home', link: '/dashboard' },
    { label: 'Transactions', icon: 'list', link: '/transactions' },
    { label: 'Invoices', icon: 'receipt' },
    { label: 'Statement', icon: 'file' },
    { label: 'Reports', icon: 'chart' },
    { label: 'AI insights', icon: 'sparkles' },
  ];
  readonly setup: NavItem[] = [
    { label: 'Cards', icon: 'card', link: '/cards' },
    { label: 'Categories', icon: 'tag', link: '/categories' },
    { label: 'Account and members', icon: 'users', link: '/accounts' },
  ];

  constructor() { this.ws.load(); }

  pick(id: string) {
    this.ws.select(id);
    this.switcherOpen.set(false);
  }

  newExpense() { this.addOpen.set(false); this.router.navigateByUrl('/transactions/new'); }
  newIncome() { this.addOpen.set(false); this.ui.showNotReady(); }
}
