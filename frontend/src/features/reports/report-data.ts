import type { Account, Card, Category, Expense, IsoDate, PaymentMethod } from '../../api/types'
import { shiftYearMonth, yearMonthOf, type YearMonth } from '../../lib/dates'
import { paymentMethodLabel } from '../../lib/format'
import { sumAmounts } from '../../lib/installments'

export const UNCATEGORIZED_KEY = '__none'
export const UNCATEGORIZED_LABEL = 'Sem categoria'

export type ReportScope = 'account' | 'all'

/** Despesa com os rótulos já resolvidos, pronta para agrupar, listar e exportar. */
export interface ReportRow extends Expense {
  accountName: string
  categoryKey: string
  categoryName: string
  cardKey: string
  cardName: string
  ownerName: string
}

export interface ReportSources {
  scope: ReportScope
  accounts: Account[]
  categories: Category[]
  cards: Card[]
  expenses: Expense[]
  userName: (id: string) => string
}

const normalizeName = (name: string) => name.trim().toLocaleLowerCase('pt-BR')

/**
 * No relatório unificado as categorias são agrupadas pelo nome (cada conta tem as suas, com ids
 * diferentes), e os cartões levam o nome da conta para não se confundirem.
 */
export function buildRows({ scope, accounts, categories, cards, expenses, userName }: ReportSources): ReportRow[] {
  const accountById = new Map(accounts.map((account) => [account.id, account]))
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  const cardById = new Map(cards.map((card) => [card.id, card]))
  const unified = scope === 'all'

  return expenses
    .filter((expense) => accountById.has(expense.accountId))
    .map((expense) => {
      const accountName = accountById.get(expense.accountId)!.name
      const category = expense.categoryId ? categoryById.get(expense.categoryId) : undefined
      const card = cardById.get(expense.cardId)
      const cardName = card ? card.name : 'Cartão desconhecido'
      return {
        ...expense,
        amount: Number(expense.amount),
        accountName,
        categoryKey: category ? (unified ? `name:${normalizeName(category.name)}` : category.id) : UNCATEGORIZED_KEY,
        categoryName: category?.name ?? UNCATEGORIZED_LABEL,
        cardKey: expense.cardId,
        cardName: unified ? `${cardName} · ${accountName}` : cardName,
        ownerName: userName(expense.ownerId),
      }
    })
}

// ---------------------------------------------------------------- período

export type Period =
  | { kind: 'month'; month: YearMonth }
  | { kind: 'year'; year: number }
  | { kind: 'range'; from: IsoDate; to: IsoDate }
  | { kind: 'all' }

const monthKey = ({ year, month }: YearMonth) => `${year}-${String(month).padStart(2, '0')}`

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

// ---------------------------------------------------------------- agrupamentos

export type Dimension = 'category' | 'card' | 'owner' | 'account' | 'paymentMethod'

export const dimensionLabel: Record<Dimension, string> = {
  category: 'Categoria',
  card: 'Cartão',
  owner: 'Quem pagou',
  account: 'Conta',
  paymentMethod: 'Forma de pagamento',
}

export function dimensionOf(row: ReportRow, dimension: Dimension): { key: string; label: string } {
  switch (dimension) {
    case 'category':
      return { key: row.categoryKey, label: row.categoryName }
    case 'card':
      return { key: row.cardKey, label: row.cardName }
    case 'owner':
      return { key: row.ownerId, label: row.ownerName }
    case 'account':
      return { key: row.accountId, label: row.accountName }
    case 'paymentMethod':
      return { key: row.paymentMethod, label: paymentMethodLabel[row.paymentMethod as PaymentMethod] }
  }
}

export interface Group {
  key: string
  label: string
  total: number
  count: number
  share: number
}

export function groupBy(rows: ReportRow[], dimension: Dimension): Group[] {
  const buckets = new Map<string, { label: string; rows: ReportRow[] }>()
  for (const row of rows) {
    const { key, label } = dimensionOf(row, dimension)
    const bucket = buckets.get(key) ?? { label, rows: [] }
    bucket.rows.push(row)
    buckets.set(key, bucket)
  }
  const grandTotal = sumAmounts(rows)
  return [...buckets]
    .map(([key, bucket]) => {
      const total = sumAmounts(bucket.rows)
      return { key, label: bucket.label, total, count: bucket.rows.length, share: grandTotal ? total / grandTotal : 0 }
    })
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
}

export interface Summary {
  total: number
  count: number
  average: number
  credit: number
  debit: number
  installments: number
  installmentsCount: number
  uncategorized: number
  uncategorizedCount: number
}

export function summarize(rows: ReportRow[]): Summary {
  const credit = rows.filter((row) => row.paymentMethod === 'CREDIT')
  const parcels = rows.filter((row) => row.isInInstallments)
  const uncategorized = rows.filter((row) => row.categoryKey === UNCATEGORIZED_KEY)
  const total = sumAmounts(rows)
  return {
    total,
    count: rows.length,
    average: rows.length ? Math.round((total / rows.length) * 100) / 100 : 0,
    credit: sumAmounts(credit),
    debit: sumAmounts(rows.filter((row) => row.paymentMethod === 'DEBIT')),
    installments: sumAmounts(parcels),
    installmentsCount: parcels.length,
    uncategorized: sumAmounts(uncategorized),
    uncategorizedCount: uncategorized.length,
  }
}

// ---------------------------------------------------------------- série mensal

export interface MonthPoint {
  month: YearMonth
  total: number
  count: number
  inPeriod: boolean
}

function monthsBetween(start: YearMonth, end: YearMonth): YearMonth[] {
  const result: YearMonth[] = []
  for (let cursor = start; monthKey(cursor) <= monthKey(end); cursor = shiftYearMonth(cursor, 1)) result.push(cursor)
  return result
}

/** Meses exibidos no gráfico: o período e, no modo mensal, os 11 meses anteriores como contexto. */
function chartMonths(rows: ReportRow[], period: Period): YearMonth[] {
  switch (period.kind) {
    case 'month':
      return monthsBetween(shiftYearMonth(period.month, -11), period.month)
    case 'year':
      return monthsBetween({ year: period.year, month: 1 }, { year: period.year, month: 12 })
    case 'range':
    case 'all': {
      const dates = rows.filter((row) => inPeriod(row.expenseDate, period)).map((row) => row.expenseDate).sort()
      const first = period.kind === 'range' && period.from ? period.from : dates[0]
      const last = period.kind === 'range' && period.to ? period.to : dates[dates.length - 1]
      if (!first || !last || first > last) return []
      return monthsBetween(yearMonthOf(first), yearMonthOf(last))
    }
  }
}

export function monthlySeries(rows: ReportRow[], period: Period): MonthPoint[] {
  const byMonth = new Map<string, ReportRow[]>()
  for (const row of rows) {
    const key = row.expenseDate.slice(0, 7)
    const monthRows = byMonth.get(key)
    if (monthRows) monthRows.push(row)
    else byMonth.set(key, [row])
  }
  return chartMonths(rows, period).map((month) => {
    const monthRows = byMonth.get(monthKey(month)) ?? []
    return {
      month,
      total: sumAmounts(monthRows),
      count: monthRows.length,
      inPeriod: period.kind === 'month' ? monthKey(month) === monthKey(period.month) : true,
    }
  })
}

// ---------------------------------------------------------------- exportação

const csvCell = (value: string) => (/[";\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
const csvAmount = (value: number) => value.toFixed(2).replace('.', ',')

/** CSV separado por ";" e com vírgula decimal, como o Excel em pt-BR espera. */
export function toCsv(rows: ReportRow[], includeAccount: boolean): string {
  const header = [
    'Data',
    ...(includeAccount ? ['Conta'] : []),
    'Despesa',
    'Descrição',
    'Categoria',
    'Cartão',
    'Forma de pagamento',
    'Parcela',
    'Quem pagou',
    'Valor',
  ]
  const lines = rows.map((row) =>
    [
      row.expenseDate,
      ...(includeAccount ? [row.accountName] : []),
      row.name,
      row.description ?? '',
      row.categoryName,
      row.cardName,
      paymentMethodLabel[row.paymentMethod],
      row.isInInstallments ? `${row.currentInstallment}/${row.installmentsNumber}` : '',
      row.ownerName,
      csvAmount(row.amount),
    ]
      .map(csvCell)
      .join(';'),
  )
  return [header.join(';'), ...lines].join('\r\n')
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob(['﻿', content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
