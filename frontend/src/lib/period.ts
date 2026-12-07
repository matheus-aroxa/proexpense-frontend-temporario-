import type { IsoDate } from '../api/types'
import type { YearMonth } from './dates'

/** Intervalo de datas considerado em listagens e relatórios. */
export type Period =
  | { kind: 'month'; month: YearMonth }
  | { kind: 'year'; year: number }
  | { kind: 'range'; from: IsoDate; to: IsoDate }
  | { kind: 'all' }

export const monthKey = ({ year, month }: YearMonth) => `${year}-${String(month).padStart(2, '0')}`

export function inPeriod(date: IsoDate, period: Period): boolean {
  switch (period.kind) {
    case 'month':
      return date.startsWith(monthKey(period.month))
    case 'year':
      return date.startsWith(`${period.year}-`)
    case 'range':
      return (!period.from || date >= period.from) && (!period.to || date <= period.to)
    case 'all':
      return true
  }
}
