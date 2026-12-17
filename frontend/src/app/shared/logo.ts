import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let seq = 0;

/** Prism: the ProExpense logo, a rhombus split into a light and a dark half. */
@Component({
  selector: 'pe-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: inline-flex; flex: none' },
  template: `<svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient [attr.id]="a" x1="8" y1="8" x2="40" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#A3A4A8"/></linearGradient>
      <linearGradient [attr.id]="b" x1="56" y1="56" x2="24" y2="8" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2E3036"/><stop offset="1" stop-color="#6E7076"/></linearGradient>
    </defs>
    <path d="M31 6L11 32l20 26z" [attr.fill]="'url(#' + a + ')'"/><path d="M33 6l20 26-20 26z" [attr.fill]="'url(#' + b + ')'"/></svg>`,
})
export class Logo {
  readonly size = input(24);
  private readonly n = ++seq;
  readonly a = `pe-pa-${this.n}`;
  readonly b = `pe-pb-${this.n}`;
}
