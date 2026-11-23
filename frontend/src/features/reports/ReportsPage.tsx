import { useMemo, useState, type ReactNode } from 'react'
import type { PaymentMethod } from '../../api/types'
import { ChartIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon, DownloadIcon, RefreshIcon } from '../../components/icons'
import { Alert, Badge, Button, EmptyState, IconButton, LoadingState, PageHeader, Panel, Select, StatTile, TextInput } from '../../components/ui'
import { currentYearMonth, shiftYearMonth, todayIso } from '../../lib/dates'
import { formatCurrency, formatDate, formatMonth, paymentMethodLabel } from '../../lib/format'
import { useWorkspace } from '../../session/workspace-context'
import {
  UNCATEGORIZED_KEY,
  buildRows,
  dimensionLabel,
  dimensionOf,
  downloadCsv,
  groupBy,
  inPeriod,
  monthlySeries,
  summarize,
  toCsv,
  type Dimension,
  type Group,
  type MonthPoint,
  type Period,
  type ReportRow,
  type ReportScope,
} from './report-data'
import { useAllAccountsSources } from './useAllAccountsSources'

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })
const compactCurrency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short' })

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Período e forma de pagamento escolhidos, mantidos ao alternar entre conta e todas as contas. */
interface ReportFilters {
  period: Period
  method: PaymentMethod | ''
}

interface FiltersProps {
  filters: ReportFilters
  onFiltersChange: (filters: ReportFilters) => void
}

export function ReportsPage() {
  const [scope, setScope] = useState<ReportScope>('account')
  const [filters, setFilters] = useState<ReportFilters>({ period: { kind: 'month', month: currentYearMonth() }, method: '' })
  const { account } = useWorkspace()

  const scopeSwitch = (
    <Segmented
      label="Abrangência do relatório"
      value={scope}
      onChange={setScope}
      options={[
        { value: 'account', label: `Conta ${account.name}` },
        { value: 'all', label: 'Todas as contas' },
      ]}
    />
  )

  return scope === 'account' ? (
    <AccountReport scopeSwitch={scopeSwitch} filters={filters} onFiltersChange={setFilters} />
  ) : (
    <UnifiedReport scopeSwitch={scopeSwitch} filters={filters} onFiltersChange={setFilters} />
  )
}

function AccountReport({ scopeSwitch, ...filterProps }: { scopeSwitch: ReactNode } & FiltersProps) {
  const { account, categories, cards, expenses, userName } = useWorkspace()
  const rows = useMemo(
    () => buildRows({ scope: 'account', accounts: [account], categories, cards, expenses, userName }),
    [account, categories, cards, expenses, userName],
  )
  return (
    <ReportView
      {...filterProps}
      scope="account"
      rows={rows}
      scopeSwitch={scopeSwitch}
      title={`Relatório · ${account.name}`}
      description="Gastos detalhados da conta selecionada."
      filename={`relatorio-${account.name}`}
    />
  )
}

function UnifiedReport({ scopeSwitch, ...filterProps }: { scopeSwitch: ReactNode } & FiltersProps) {
  const { me, userName } = useWorkspace()
  const { data, error, loading, reload } = useAllAccountsSources(me.id)
  const rows = useMemo(() => (data ? buildRows({ scope: 'all', ...data, userName }) : []), [data, userName])

  if (!data) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Relatório unificado" actions={scopeSwitch} />
        {error ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex-1">
              <Alert>{error}</Alert>
            </div>
            <Button variant="secondary" size="sm" onClick={reload}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <LoadingState label="Carregando todas as suas contas…" />
        )}
      </div>
    )
  }

  return (
    <ReportView
      {...filterProps}
      scope="all"
      rows={rows}
      scopeSwitch={scopeSwitch}
      title="Relatório unificado"
      description={`Gastos somados de ${plural(data.accounts.length, 'conta', 'contas')}: ${data.accounts.map((account) => account.name).join(', ')}. Categorias com o mesmo nome são agrupadas.`}
      filename="relatorio-unificado"
      error={error}
      refresh={
        <IconButton label="Atualizar contas" onClick={reload} disabled={loading}>
          <RefreshIcon className={loading ? 'animate-spin' : ''} />
        </IconButton>
      }
    />
  )
}

// ---------------------------------------------------------------- relatório

const ACCOUNT_DIMENSIONS: Dimension[] = ['category', 'card', 'owner', 'paymentMethod']
const UNIFIED_DIMENSIONS: Dimension[] = ['account', 'category', 'card', 'owner']

type Selection = { dimension: Dimension; key: string; label: string } | null

interface ReportViewProps extends FiltersProps {
  scope: ReportScope
  rows: ReportRow[]
  scopeSwitch: ReactNode
  title: string
  description: string
  filename: string
  error?: string | null
  refresh?: ReactNode
}

function ReportView({ scope, rows, scopeSwitch, title, description, filename, error, refresh, filters, onFiltersChange }: ReportViewProps) {
  const { period, method } = filters
  const [selection, setSelection] = useState<Selection>(null)

  const byMethod = useMemo(() => (method ? rows.filter((row) => row.paymentMethod === method) : rows), [rows, method])
  const periodRows = useMemo(() => byMethod.filter((row) => inPeriod(row.expenseDate, period)), [byMethod, period])
  const summary = useMemo(() => summarize(periodRows), [periodRows])
  const series = useMemo(() => monthlySeries(byMethod, period), [byMethod, period])

  const dimensions = scope === 'all' ? UNIFIED_DIMENSIONS : ACCOUNT_DIMENSIONS
  const groups = useMemo(
    () => Object.fromEntries(dimensions.map((dimension) => [dimension, groupBy(periodRows, dimension)])) as Record<Dimension, Group[]>,
    [periodRows, dimensions],
  )

  const details = useMemo(
    () =>
      periodRows
        .filter((row) => !selection || dimensionOf(row, selection.dimension).key === selection.key)
        .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate) || a.name.localeCompare(b.name)),
    [periodRows, selection],
  )

  function changePeriod(next: Period) {
    onFiltersChange({ ...filters, period: next })
    setSelection(null)
  }

  function exportCsv() {
    const slug = (filename + '-' + periodSlug(period))
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w-]+/g, '-')
      .toLowerCase()
    downloadCsv(`${slug}.csv`, toCsv(details, scope === 'all'))
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            {refresh}
            {scopeSwitch}
          </>
        }
      />

      {error && <Alert>{error}</Alert>}

      <div className="flex flex-wrap items-center gap-2">
        <PeriodPicker period={period} onChange={changePeriod} />
        <div className="w-full sm:ml-auto sm:w-48">
          <Select
            aria-label="Forma de pagamento"
            value={method}
            onChange={(event) => {
              onFiltersChange({ ...filters, method: event.target.value as PaymentMethod | '' })
              setSelection(null)
            }}
          >
            <option value="">Crédito e débito</option>
            <option value="CREDIT">Só crédito</option>
            <option value="DEBIT">Só débito</option>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatTile label="Total" value={formatCurrency(summary.total)} detail={`${plural(summary.count, 'lançamento', 'lançamentos')} · média ${formatCurrency(summary.average)}`} />
        <StatTile label="Crédito" value={formatCurrency(summary.credit)} detail={shareOf(summary.credit, summary.total)} />
        <StatTile label="Débito" value={formatCurrency(summary.debit)} detail={shareOf(summary.debit, summary.total)} />
        <StatTile label="Em parcelas" value={formatCurrency(summary.installments)} detail={plural(summary.installmentsCount, 'parcela', 'parcelas')} />
        <StatTile
          label="Sem categoria"
          value={formatCurrency(summary.uncategorized)}
          detail={`${plural(summary.uncategorizedCount, 'lançamento', 'lançamentos')} · ${shareOf(summary.uncategorized, summary.total)}`}
        />
      </div>

      <MonthlyChart
        points={series}
        highlightMonth={period.kind === 'month'}
        onSelectMonth={(month) => changePeriod({ kind: 'month', month })}
      />

      {periodRows.length === 0 ? (
        <Panel>
          <EmptyState icon={<ChartIcon />} title="Nenhum gasto no período" description="Escolha outro período ou forma de pagamento." />
        </Panel>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {dimensions.map((dimension) => (
              <Breakdown
                key={dimension}
                title={`Por ${dimensionLabel[dimension].toLowerCase()}`}
                groups={groups[dimension]}
                selectedKey={selection?.dimension === dimension ? selection.key : null}
                onSelect={(group) =>
                  setSelection((current) =>
                    current?.dimension === dimension && current.key === group.key ? null : { dimension, key: group.key, label: group.label },
                  )
                }
              />
            ))}
          </div>

          <DetailTable
            rows={details}
            showAccount={scope === 'all'}
            selection={selection}
            onClearSelection={() => setSelection(null)}
            onExport={exportCsv}
          />
        </>
      )}
    </div>
  )
}

const shareOf = (value: number, total: number) => (total ? `${percent.format(value / total)} do total` : '—')

function periodSlug(period: Period) {
  switch (period.kind) {
    case 'month':
      return `${period.month.year}-${String(period.month.month).padStart(2, '0')}`
    case 'year':
      return String(period.year)
    case 'range':
      return `${period.from || 'inicio'}-a-${period.to || 'fim'}`
    case 'all':
      return 'completo'
  }
}

// ---------------------------------------------------------------- período

function PeriodPicker({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
  const today = todayIso()
  const thisMonth = currentYearMonth()

  function switchKind(kind: Period['kind']) {
    if (kind === period.kind) return
    if (kind === 'month') onChange({ kind, month: period.kind === 'year' ? { year: period.year, month: thisMonth.month } : thisMonth })
    else if (kind === 'year') onChange({ kind, year: period.kind === 'month' ? period.month.year : thisMonth.year })
    else if (kind === 'range') onChange({ kind, from: `${today.slice(0, 8)}01`, to: today })
    else onChange({ kind })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        label="Período"
        value={period.kind}
        onChange={switchKind}
        options={[
          { value: 'month', label: 'Mês' },
          { value: 'year', label: 'Ano' },
          { value: 'range', label: 'Intervalo' },
          { value: 'all', label: 'Tudo' },
        ]}
      />
      {period.kind === 'month' && (
        <Stepper
          label={formatMonth(period.month.year, period.month.month)}
          onPrevious={() => onChange({ kind: 'month', month: shiftYearMonth(period.month, -1) })}
          onNext={() => onChange({ kind: 'month', month: shiftYearMonth(period.month, 1) })}
          onReset={() => onChange({ kind: 'month', month: thisMonth })}
        />
      )}
      {period.kind === 'year' && (
        <Stepper
          label={String(period.year)}
          onPrevious={() => onChange({ kind: 'year', year: period.year - 1 })}
          onNext={() => onChange({ kind: 'year', year: period.year + 1 })}
          onReset={() => onChange({ kind: 'year', year: thisMonth.year })}
        />
      )}
      {period.kind === 'range' && (
        <div className="flex items-center gap-2">
          <TextInput
            type="date"
            aria-label="Data inicial"
            className="w-auto"
            value={period.from}
            max={period.to || undefined}
            onChange={(event) => onChange({ ...period, from: event.target.value })}
          />
          <span className="text-sm text-ink-3">até</span>
          <TextInput
            type="date"
            aria-label="Data final"
            className="w-auto"
            value={period.to}
            min={period.from || undefined}
            onChange={(event) => onChange({ ...period, to: event.target.value })}
          />
        </div>
      )}
    </div>
  )
}

function Stepper({ label, onPrevious, onNext, onReset }: { label: string; onPrevious: () => void; onNext: () => void; onReset: () => void }) {
  return (
    <div className="flex items-center rounded-lg border border-line bg-surface">
      <IconButton label="Anterior" onClick={onPrevious}>
        <ChevronLeftIcon />
      </IconButton>
      <button type="button" className="min-w-36 px-2 text-sm font-medium text-ink" onClick={onReset} title="Voltar para o atual">
        {label}
      </button>
      <IconButton label="Próximo" onClick={onNext}>
        <ChevronRightIcon />
      </IconButton>
    </div>
  )
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-surface-2 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cx(
            'max-w-48 truncate rounded-md px-3 py-1.5 text-sm font-medium transition',
            'focus-visible:outline-2 focus-visible:outline-brand',
            option.value === value ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- gráfico mensal

function niceCeiling(value: number) {
  if (value <= 0) return 1
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return ([1, 2, 2.5, 5, 10].find((step) => step * magnitude >= value) ?? 10) * magnitude
}

function monthLabel(point: MonthPoint) {
  return shortMonth.format(new Date(point.month.year, point.month.month - 1, 1)).replace('.', '')
}

function MonthlyChart({
  points,
  highlightMonth,
  onSelectMonth,
}: {
  points: MonthPoint[]
  highlightMonth: boolean
  onSelectMonth: (month: MonthPoint['month']) => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  if (points.length === 0) return null

  const ceiling = niceCeiling(Math.max(...points.map((point) => point.total)))
  const labelEvery = Math.ceil(points.length / 12)
  const active = hovered === null ? null : points[hovered]

  return (
    <Panel className="p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Gastos por mês</h2>
        <span className="text-xs text-ink-3">
          {highlightMonth ? 'Mês selecionado e os 11 anteriores' : 'Clique em um mês para detalhá-lo'}
        </span>
      </div>

      <div className="overflow-x-auto pt-2">
        <div className="flex gap-2" style={{ minWidth: points.length * 18 + 64 }}>
          {/* Eixo y: só três linhas de referência, discretas. */}
          <div className="relative h-44 w-14 shrink-0 text-right text-[11px] text-ink-3">
            {[1, 0.5, 0].map((fraction) => (
              <span key={fraction} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - fraction) * 100}%` }}>
                {compactCurrency.format(ceiling * fraction)}
              </span>
            ))}
          </div>

          <div className="min-w-0 flex-1">
            <div className="relative h-44" onMouseLeave={() => setHovered(null)}>
              {[1, 0.5, 0].map((fraction) => (
                <div key={fraction} className="absolute inset-x-0 border-t border-line" style={{ top: `${(1 - fraction) * 100}%` }} />
              ))}

              <div className="absolute inset-0 flex items-end gap-[2px]">
                {points.map((point, index) => {
                  const height = point.total > 0 ? Math.max(2, (point.total / ceiling) * 100) : 0
                  const label = formatMonth(point.month.year, point.month.month)
                  return (
                    <button
                      key={`${point.month.year}-${point.month.month}`}
                      type="button"
                      className="group flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline-none"
                      aria-label={`${label}: ${formatCurrency(point.total)}, ${plural(point.count, 'lançamento', 'lançamentos')}`}
                      onMouseEnter={() => setHovered(index)}
                      onFocus={() => setHovered(index)}
                      onBlur={() => setHovered(null)}
                      onClick={() => onSelectMonth(point.month)}
                    >
                      <span
                        className={cx(
                          'block w-full max-w-10 rounded-t-[4px] transition-colors',
                          'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-brand',
                          point.inPeriod ? 'bg-brand' : 'bg-brand/35',
                          hovered === index && 'brightness-110',
                        )}
                        style={{ height: `${height}%` }}
                      />
                    </button>
                  )
                })}
              </div>

              {active && hovered !== null && (
                <div
                  className={cx(
                    'pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg',
                    hovered < points.length * 0.2 ? '' : hovered > points.length * 0.8 ? '-translate-x-full' : '-translate-x-1/2',
                  )}
                  style={{ left: `${((hovered + 0.5) / points.length) * 100}%` }}
                >
                  <div className="font-medium whitespace-nowrap text-ink">{formatMonth(active.month.year, active.month.month)}</div>
                  <div className="whitespace-nowrap text-ink-2">
                    {formatCurrency(active.total)} · {plural(active.count, 'lançamento', 'lançamentos')}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-1.5 flex gap-[2px] text-[11px] text-ink-3">
              {points.map((point, index) => (
                <span key={`${point.month.year}-${point.month.month}`} className="min-w-0 flex-1 text-center leading-tight">
                  {index % labelEvery === 0 && (
                    <>
                      {monthLabel(point)}
                      {(index === 0 || point.month.month === 1) && <span className="block">{point.month.year}</span>}
                    </>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  )
}

// ---------------------------------------------------------------- quebras

const BREAKDOWN_LIMIT = 6

function Breakdown({
  title,
  groups,
  selectedKey,
  onSelect,
}: {
  title: string
  groups: Group[]
  selectedKey: string | null
  onSelect: (group: Group) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? groups : groups.slice(0, BREAKDOWN_LIMIT)
  const top = Math.max(...groups.map((group) => group.total), 0.01)

  return (
    <Panel className="overflow-hidden">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <span className="text-xs text-ink-3">{plural(groups.length, 'item', 'itens')}</span>
      </div>
      <ul className="divide-y divide-line">
        {visible.map((group) => {
          const uncategorized = group.key === UNCATEGORIZED_KEY
          const selected = group.key === selectedKey
          return (
            <li key={group.key}>
              <button
                type="button"
                onClick={() => onSelect(group)}
                aria-pressed={selected}
                title={selected ? 'Remover filtro do detalhamento' : 'Filtrar o detalhamento'}
                className={cx(
                  'flex w-full flex-col gap-1.5 px-4 py-2.5 text-left transition hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none',
                  selected && 'bg-brand-soft hover:bg-brand-soft',
                )}
              >
                <span className="flex items-baseline gap-3 text-sm">
                  <span className={cx('min-w-0 flex-1 truncate font-medium', uncategorized ? 'text-ink-2 italic' : 'text-ink')}>{group.label}</span>
                  <span className="text-xs whitespace-nowrap text-ink-3">
                    {plural(group.count, 'lanç.', 'lanç.')} · {percent.format(group.share)}
                  </span>
                  <span className="w-28 text-right font-medium whitespace-nowrap text-ink">{formatCurrency(group.total)}</span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className={cx('block h-full rounded-full', uncategorized ? 'bg-ink-3' : 'bg-brand')}
                    style={{ width: `${(group.total / top) * 100}%` }}
                  />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {groups.length > BREAKDOWN_LIMIT && (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="w-full border-t border-line px-4 py-2 text-sm font-medium text-brand hover:bg-surface-2"
        >
          {expanded ? 'Mostrar menos' : `Mostrar todos (${groups.length})`}
        </button>
      )}
    </Panel>
  )
}

// ---------------------------------------------------------------- detalhamento

const DETAIL_PAGE = 50

function DetailTable({
  rows,
  showAccount,
  selection,
  onClearSelection,
  onExport,
}: {
  rows: ReportRow[]
  showAccount: boolean
  selection: Selection
  onClearSelection: () => void
  onExport: () => void
}) {
  const [limit, setLimit] = useState(DETAIL_PAGE)
  const today = todayIso()
  const visible = rows.slice(0, limit)
  const total = rows.reduce((sum, row) => sum + row.amount, 0)

  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Detalhamento</h2>
        {selection && (
          <span className="inline-flex items-center gap-1 rounded-md bg-brand-soft py-0.5 pr-0.5 pl-2 text-xs font-medium text-brand">
            {dimensionLabel[selection.dimension]}: {selection.label}
            <button type="button" onClick={onClearSelection} aria-label="Remover filtro" className="rounded p-0.5 hover:bg-brand/15">
              <CloseIcon width={14} height={14} />
            </button>
          </span>
        )}
        <span className="text-xs text-ink-3">
          {plural(rows.length, 'lançamento', 'lançamentos')} · {formatCurrency(Math.round(total * 100) / 100)}
        </span>
        <Button variant="secondary" size="sm" icon={<DownloadIcon />} className="ml-auto" onClick={onExport} disabled={rows.length === 0}>
          Exportar CSV
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs tracking-wide text-ink-3 uppercase">
              <th className="px-4 py-2.5 font-medium">Data</th>
              <th className="px-4 py-2.5 font-medium">Despesa</th>
              {showAccount && <th className="hidden px-4 py-2.5 font-medium md:table-cell">Conta</th>}
              <th className="hidden px-4 py-2.5 font-medium md:table-cell">Categoria</th>
              <th className="hidden px-4 py-2.5 font-medium lg:table-cell">Cartão</th>
              <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Quem pagou</th>
              <th className="px-4 py-2.5 text-right font-medium">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((row) => (
              <tr key={row.id} className="hover:bg-surface-2/60">
                <td className="px-4 py-2.5 whitespace-nowrap text-ink-2">
                  {formatDate(row.expenseDate)}
                  {row.expenseDate > today && (
                    <Badge tone="warn" className="ml-2">
                      futura
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{row.name}</span>
                    {row.isInInstallments && (
                      <Badge tone="info">
                        {row.currentInstallment}/{row.installmentsNumber}
                      </Badge>
                    )}
                  </div>
                  {row.description && <div className="mt-0.5 text-xs text-ink-3">{row.description}</div>}
                </td>
                {showAccount && <td className="hidden px-4 py-2.5 whitespace-nowrap text-ink-2 md:table-cell">{row.accountName}</td>}
                <td className="hidden px-4 py-2.5 md:table-cell">
                  {row.categoryKey === UNCATEGORIZED_KEY ? <span className="text-ink-3 italic">Sem categoria</span> : <Badge>{row.categoryName}</Badge>}
                </td>
                <td className="hidden px-4 py-2.5 whitespace-nowrap text-ink-2 lg:table-cell">
                  {row.cardName}
                  <span className="ml-1.5 text-xs text-ink-3">{paymentMethodLabel[row.paymentMethod]}</span>
                </td>
                <td className="hidden px-4 py-2.5 whitespace-nowrap text-ink-2 sm:table-cell">{row.ownerName}</td>
                <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap text-ink">{formatCurrency(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((current) => current + DETAIL_PAGE)}
          className="w-full border-t border-line px-4 py-2.5 text-sm font-medium text-brand hover:bg-surface-2"
        >
          Mostrar mais ({rows.length - limit} restantes)
        </button>
      )}
    </Panel>
  )
}
