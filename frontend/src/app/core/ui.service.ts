import { Injectable, signal } from '@angular/core';

/** App-wide feedback: the "not ready yet" popup and short confirmations. */
@Injectable({ providedIn: 'root' })
export class Ui {
  readonly notReady = signal(false);
  readonly toast = signal<string | null>(null);
  private timer?: ReturnType<typeof setTimeout>;

  showNotReady() { this.notReady.set(true); }
  closeNotReady() { this.notReady.set(false); }

  say(message: string) {
    this.toast.set(message);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.toast.set(null), 3200);
  }
}
