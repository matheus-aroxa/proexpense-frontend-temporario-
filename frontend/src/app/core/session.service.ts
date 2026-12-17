import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api.service';
import { User } from './api.types';

const TOKEN = 'proexpense.token';
const REFRESH = 'proexpense.refresh';
const USER = 'proexpense.user';

function decodeSubject(token: string): { sub?: string; exp?: number } {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')))));
  } catch { return {}; }
}

/** Who is signed in. The token subject is the email; the user id comes from the users list. */
@Injectable({ providedIn: 'root' })
export class Session {
  private api = inject(Api);
  private router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN));
  readonly refreshToken = signal<string | null>(localStorage.getItem(REFRESH));
  readonly user = signal<User | null>(JSON.parse(localStorage.getItem(USER) ?? 'null'));
  readonly signedIn = computed(() => !!this.token() && !!this.user());

  async signIn(email: string, password: string) {
    const res = await this.api.auth.signIn(email.trim(), password);
    this.setTokens(res.token, res.refreshToken ?? null);
    const sub = (decodeSubject(res.token).sub ?? email).toLowerCase();
    const me = (await this.api.users.list()).find(u => u.email.toLowerCase() === sub);
    if (!me) throw new Error('Signed in, but your user wasn\u2019t found.');
    this.user.set(me);
    localStorage.setItem(USER, JSON.stringify(me));
  }

  setTokens(token: string | null, refresh: string | null | undefined) {
    this.token.set(token);
    token ? localStorage.setItem(TOKEN, token) : localStorage.removeItem(TOKEN);
    if (refresh !== undefined) {
      this.refreshToken.set(refresh);
      refresh ? localStorage.setItem(REFRESH, refresh) : localStorage.removeItem(REFRESH);
    }
  }

  async signOut() {
    const refresh = this.refreshToken();
    if (refresh) this.api.auth.logout(refresh).catch(() => undefined);
    this.clear();
  }

  clear() {
    this.setTokens(null, null);
    this.user.set(null);
    localStorage.removeItem(USER);
    this.router.navigateByUrl('/signin');
  }
}
