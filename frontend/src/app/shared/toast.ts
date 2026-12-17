import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Ui } from '../core/ui.service';
import { Icon } from './icon';

@Component({
  selector: 'pe-toast',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (ui.toast(); as t) { <div class="toast" role="status"><pe-icon name="check" [size]="16" />{{ t }}</div> }`,
  styles: `.toast { position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%); z-index: 60; display: flex; align-items: center; gap: 10px;
    padding: 12px 16px; border-radius: 12px; background: #141518; border: 1px solid #2a2c31; box-shadow: 0 20px 50px #000; font-weight: 500; }
    @media (max-width: 860px) { .toast { bottom: 104px; } }`,
})
export class Toast { readonly ui = inject(Ui); }
