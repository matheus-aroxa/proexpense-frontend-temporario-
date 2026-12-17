import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { initials } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Workspace } from '../../core/workspace.service';
import { Icon } from '../../shared/icon';
import { Tile } from '../../shared/tile';

/** Phone only: shortcuts to everything outside the tab bar, with the profile on top. */
@Component({
  selector: 'pe-more',
  imports: [RouterLink, Icon, Tile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero profile">
      <span class="avatar">{{ initials(session.user()?.name ?? '') }}</span>
      <span class="two"><span>{{ session.user()?.name }}</span><span>{{ session.user()?.email }}</span></span>
      <a routerLink="/settings" class="btn2 open">Open settings</a>
    </section>
    <label class="lbl acc">Account
      <select class="input" [value]="ws.current()?.id ?? ''" (change)="ws.select($any($event.target).value)">
        @for (a of ws.accounts(); track a.id) { <option [value]="a.id" [selected]="a.id === ws.current()?.id">{{ a.name }}</option> }
      </select>
    </label>
    <nav class="rows" aria-label="More">
      @for (i of items; track i.label) {
        @if (i.link) { <a [routerLink]="i.link" class="row item"><pe-tile [icon]="i.icon" [size]="40" /><span class="grow">{{ i.label }}</span><pe-icon name="right" [size]="16" /></a> }
        @else { <button type="button" class="row item" (click)="ui.showNotReady()"><pe-tile [icon]="i.icon" [size]="40" /><span class="grow">{{ i.label }}</span><pe-icon name="right" [size]="16" /></button> }
      }
    </nav>
    <button type="button" class="btn2 block" (click)="session.signOut()"><pe-icon name="logout" [size]="16" />Sign out</button>`,
  styles: `
    :host { display: contents; }
    .profile { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 22px; }
    .profile .avatar { width: 56px; height: 56px; font-size: 18px; }
    .profile .two > :first-child { font-size: 20px; font-weight: 600; color: #fff; }
    .open { margin-top: 4px; }
    .item { appearance: none; border: 0; background: transparent; color: inherit; font: 500 15px 'Archivo', sans-serif; text-decoration: none; width: 100%; text-align: left; cursor: pointer; }
    .grow { flex: 1; }`,
})
export class More {
  readonly session = inject(Session);
  readonly ws = inject(Workspace);
  readonly ui = inject(Ui);
  readonly initials = initials;
  readonly items = [
    { label: 'Invoices', icon: 'receipt' }, { label: 'Statement', icon: 'file' }, { label: 'Reports', icon: 'chart' },
    { label: 'AI insights', icon: 'sparkles' }, { label: 'Cards', icon: 'card', link: '/cards' },
    { label: 'Categories', icon: 'tag', link: '/categories' }, { label: 'Account and members', icon: 'users', link: '/accounts' },
  ];
}
