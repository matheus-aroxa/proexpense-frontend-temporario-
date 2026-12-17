import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Account, AccountMember, Card, Category, Expense, RefreshTokenResponse, RegisterCardRequest,
  RegisterExpenseRequest, SignInResponse, UpdateCardRequest, UpdateExpenseRequest, User,
} from './api.types';
import { environment } from '../../environments/environment';

/** Thin promise-based client for every endpoint the backend already has. */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private base = `${environment.apiBase.replace(/\/$/, '')}/api/v1`;

  private get<T>(path: string) { return firstValueFrom(this.http.get<T>(this.base + path)); }
  private post<T>(path: string, body?: unknown) { return firstValueFrom(this.http.post<T>(this.base + path, body ?? null)); }
  private put<T>(path: string, body: unknown) { return firstValueFrom(this.http.put<T>(this.base + path, body)); }
  private patch<T>(path: string) { return firstValueFrom(this.http.patch<T>(this.base + path, null)); }
  private del(path: string) { return firstValueFrom(this.http.delete<void>(this.base + path)); }

  readonly auth = {
    signIn: (email: string, password: string) => this.post<SignInResponse>('/auth/signin', { email, password }),
    signUp: (name: string, email: string, password: string) => this.post<User>('/auth/signup', { name, email, password }),
    refresh: (refreshToken: string) => this.post<RefreshTokenResponse>('/auth/refresh', { refreshToken }),
    logout: (refreshToken: string) => this.post<void>('/auth/logout', { refreshToken }),
  };

  readonly users = {
    list: () => this.get<User[]>('/users'),
    get: (id: string) => this.get<User>(`/users/${id}`),
  };

  readonly accounts = {
    byUser: (userId: string) => this.get<Account[]>(`/accounts/users/${userId}`),
    create: (name: string, ownerId: string) => this.post<Account>('/accounts', { name, ownerId }),
    addUser: (accountId: string, userId: string) => this.post<Account>('/accounts/users', { accountId, userId }),
    activeMembers: (accountId: string) => this.get<AccountMember[]>(`/accounts/${accountId}/users/active`),
    activate: (accountId: string, userId: string) => this.patch<Account>(`/accounts/${accountId}/users/${userId}/activate`),
    deactivate: (accountId: string, userId: string) => this.patch<Account>(`/accounts/${accountId}/users/${userId}/deactivate`),
  };

  readonly cards = {
    byAccount: (accountId: string) => this.get<Card[]>(`/cards/accounts/${accountId}`),
    activeByAccount: (accountId: string) => this.get<Card[]>(`/cards/accounts/${accountId}/active`),
    create: (body: RegisterCardRequest) => this.post<Card>('/cards', body),
    update: (id: string, body: UpdateCardRequest) => this.put<Card>(`/cards/${id}`, body),
  };

  readonly categories = {
    byAccount: (accountId: string) => this.get<Category[]>(`/categories/accounts/${accountId}`),
    activeByAccount: (accountId: string) => this.get<Category[]>(`/categories/accounts/${accountId}/active`),
    create: (name: string, accountId: string) => this.post<Category>('/categories', { name, accountId }),
    update: (id: string, name: string, isActive: boolean) => this.put<Category>(`/categories/${id}`, { name, isActive }),
  };

  readonly expenses = {
    /** The backend only lists every expense; the app filters by account. */
    list: () => this.get<Expense[]>('/expenses'),
    get: (id: string) => this.get<Expense>(`/expenses/${id}`),
    create: (body: RegisterExpenseRequest) => this.post<Expense>('/expenses', body),
    update: (id: string, body: UpdateExpenseRequest) => this.put<Expense>(`/expenses/${id}`, body),
    remove: (id: string) => this.del(`/expenses/${id}`),
  };
}
