/** Contracts of the ProExpense backend (api/v1). Dates are ISO "YYYY-MM-DD", money comes as numbers. */
export type PaymentMethod = 'DEBIT' | 'CREDIT';
export type CardPaymentMethod = 'CREDIT' | 'DEBIT' | 'BOTH';
export type RecurrenceUnit = 'DAYS' | 'MONTHS' | 'YEARS';

export interface User { id: string; name: string; email: string; }
export interface Account { id: string; name: string; ownerId: string; }
export interface AccountMember { userId: string; name: string; isActive: boolean; }
export interface Card { id: string; ownerId: string; accountId: string; name: string; paymentMethod: CardPaymentMethod; limit: number | null; isActive: boolean; }
export interface Category { id: string; accountId: string; name: string; isActive: boolean; }
export interface Expense {
  id: string; ownerId: string; accountId: string; categoryId: string | null; cardId: string;
  name: string; description: string | null; amount: number; paymentMethod: PaymentMethod; expenseDate: string;
  isInInstallments: boolean; installmentsNumber: number; currentInstallment: number;
}

export interface SignInResponse { token: string; type: string; refreshToken?: string; }
export interface RefreshTokenResponse { token: string; type: string; }

export interface RegisterCardRequest { name: string; paymentMethod: CardPaymentMethod; limit: number | null; ownerId: string; accountId: string; }
export interface UpdateCardRequest { name: string; paymentMethod: CardPaymentMethod; limit: number | null; isActive: boolean; }
export interface RegisterExpenseRequest {
  name: string; description: string | null; amount: number; paymentMethod: PaymentMethod; expenseDate: string;
  ownerId: string; accountId: string; categoryId: string | null; cardId: string;
  isInInstallments: boolean; installmentsNumber: number;
  recurrenceUnit?: RecurrenceUnit; recurrenceInterval?: number; recurrenceDayOfMonth?: number;
}
export interface UpdateExpenseRequest {
  name: string; description: string | null; amount: number; paymentMethod: PaymentMethod;
  expenseDate: string; categoryId: string | null; cardId: string;
}

/** RFC 9457 problem detail returned by the backend. */
export interface ProblemDetail { title?: string; detail?: string; status?: number; errors?: Record<string, string[]>; }
