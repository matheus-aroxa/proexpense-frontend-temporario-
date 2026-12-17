import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { Api } from './api.service';
import { Session } from './session.service';

let refreshing: Promise<string> | null = null;

/** Adds the bearer token; on a rejected session it tries the refresh token once, then signs out. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(Session);
  const api = inject(Api);
  const isAuth = req.url.includes('/auth/');
  const token = session.token();
  const withToken = token && !isAuth ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(withToken).pipe(
    catchError((err: unknown) => {
      const rejected = err instanceof HttpErrorResponse && !isAuth && (err.status === 401 || (err.status === 403 && !err.error?.detail));
      if (!rejected) return throwError(() => err);
      const refresh = session.refreshToken();
      if (!refresh) { session.clear(); return throwError(() => err); }
      refreshing ??= api.auth.refresh(refresh).then(r => { session.setTokens(r.token, undefined); return r.token; })
        .finally(() => setTimeout(() => (refreshing = null)));
      return from(refreshing).pipe(
        switchMap(t => next(req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }))),
        catchError(e => { session.clear(); return throwError(() => e); }),
      );
    }),
  );
};
