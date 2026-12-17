import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotReady } from './shared/not-ready';
import { Toast } from './shared/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NotReady, Toast],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet /><pe-not-ready /><pe-toast />`,
})
export class App {}
