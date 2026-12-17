import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { readError } from '../../core/errors';
import { Session } from '../../core/session.service';
import { Ui } from '../../core/ui.service';
import { Icon } from '../../shared/icon';
import { Logo } from '../../shared/logo';

/** Sign in and create an account (F-01, F-02). */
@Component({
  selector: 'pe-auth',
  imports: [FormsModule, RouterLink, Logo, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class Auth {
  private api = inject(Api);
  private session = inject(Session);
  private router = inject(Router);
  readonly ui = inject(Ui);

  readonly mode = input<'signin' | 'signup'>('signin');
  readonly signup = computed(() => this.mode() === 'signup');

  name = '';
  email = '';
  password = '';
  readonly showPassword = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly fields = signal<Record<string, string>>({});
  readonly created = signal(false);

  async submit() {
    const f: Record<string, string> = {};
    if (this.signup() && !this.name.trim()) f['name'] = 'Enter your name.';
    if (!this.email.trim()) f['email'] = 'Enter your email.';
    if (!this.password) f['password'] = 'Enter your password.';
    this.fields.set(f);
    this.error.set(null);
    if (Object.keys(f).length) return;
    this.busy.set(true);
    try {
      if (this.signup()) {
        await this.api.auth.signUp(this.name.trim(), this.email.trim(), this.password);
        this.created.set(true);
      }
      await this.session.signIn(this.email, this.password);
      this.router.navigateByUrl('/dashboard');
    } catch (e) {
      const err = readError(e);
      this.fields.set(err.fields);
      this.error.set(err.status === 401 && !this.signup()
        ? 'That email and password don’t match. Check both and try again, or reset your password.'
        : err.message);
    } finally {
      this.busy.set(false);
    }
  }
}
