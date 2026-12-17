const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** R$ 1,234.56, matching the prototype. */
export const brl = (v: number | null | undefined) => `R$ ${money.format(v ?? 0)}`;
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
const full = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const shortDate = (iso: string) => day.format(new Date(iso + 'T00:00:00Z'));
export const longDate = (iso: string) => full.format(new Date(iso + 'T00:00:00Z'));
export const monthLabel = (ym: string) => monthName.format(new Date(ym + '-01T00:00:00Z'));
export const today = () => new Date().toISOString().slice(0, 10);
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('');
export const methodLabel = (m: string) => ({ DEBIT: 'Debit', CREDIT: 'Credit', BOTH: 'Debit and credit' } as Record<string, string>)[m] ?? m;
