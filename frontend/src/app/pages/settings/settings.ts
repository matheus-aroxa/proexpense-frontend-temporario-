import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { initials } from '../../core/format';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Icon } from '../../shared/icon';

/** Settings. The backend can't change the profile, password or notifications yet, so those open the not-ready popup. */
@Component({
  selector: 'pe-settings',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  readonly session = inject(Session);
  readonly ui = inject(Ui);
  readonly initials = initials;
}
