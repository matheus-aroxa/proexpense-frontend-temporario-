import { ChevronLeftIcon, ChevronRightIcon } from './icons'
import { IconButton, TextInput } from './ui'
import { currentYearMonth, shiftYearMonth, todayIso } from '../lib/dates'
import { formatMonth } from '../lib/format'
import type { Period } from '../lib/period'

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')

// ---------------------------------------------------------------- período

export function PeriodPicker({ period, onChange }: { period: Period; onChange: (period: Period) => void }) {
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

export function Segmented<T extends string>({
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
