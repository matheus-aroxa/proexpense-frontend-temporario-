import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from './api.types';

export interface ApiFailure { message: string; fields: Record<string, string>; status: number; }

/** Turns any failed call into a message for the screen plus one message per field. */
export function readError(error: unknown): ApiFailure {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return { status: 0, fields: {}, message: 'Can\u2019t reach the server. If it was asleep, wait a few seconds and try again.' };
    }
    const p = (error.error ?? {}) as ProblemDetail;
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(p.errors ?? {})) fields[k] = v[0];
    return { status: error.status, fields, message: p.detail || p.title || `Something went wrong (${error.status}). Try again.` };
  }
  return { status: -1, fields: {}, message: 'Something went wrong. Try again.' };
}
