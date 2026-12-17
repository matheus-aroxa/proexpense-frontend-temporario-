import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { Ui } from '../core/ui.service';
import { Logo } from './logo';

/** Shown for any feature the backend doesn't support yet. */
@Component({
  selector: 'pe-not-ready',
  imports: [Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ui.notReady()) {
      <div class="scrim" (click)="ui.closeNotReady()"></div>
      <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="nr-t">
        <div class="nr">
          <span class="art"><pe-logo [size]="38" /></span>
          <h2 id="nr-t">Oops, looks like you found a feature that isn’t ready yet.</h2>
          <p class="muted">Maybe come back soon.</p>
        </div>
        <button type="button" class="btn block" (click)="ui.closeNotReady()" autofocus>Go back</button>
      </section>
    }`,
  styles: `
    .nr { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; padding: 8px 4px 4px; }
    .art { width: 72px; height: 72px; border-radius: 22px; background: #16171a; border: 1px solid #2a2c31; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 60px #ffffff14; }
    h2 { margin-top: 10px; font-size: 22px; line-height: 1.3; font-weight: 600; letter-spacing: -.01em; }
    @media (max-width: 860px) { h2 { font-size: 20px; } }`,
})
export class NotReady {
  readonly ui = inject(Ui);
  @HostListener('document:keydown.escape') esc() { this.ui.closeNotReady(); }
}
