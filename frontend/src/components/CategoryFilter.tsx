import { useEffect, useRef, useState } from 'react'

export interface CategoryOption {
  key: string
  label: string
}

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')

/**
 * Seleção múltipla de categorias. Guarda as categorias *excluídas*, para que
 * categorias novas entrem consideradas por padrão.
 */
export function CategoryFilter({
  options,
  excluded,
  onChange,
  className,
}: {
  options: CategoryOption[]
  excluded: string[]
  onChange: (excluded: string[]) => void
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const excludedSet = new Set(excluded)
  const selectedCount = options.filter((option) => !excludedSet.has(option.key)).length
  const summary =
    selectedCount === options.length
      ? 'Todas as categorias'
      : selectedCount === 0
        ? 'Nenhuma categoria'
        : selectedCount === 1
          ? options.find((option) => !excludedSet.has(option.key))!.label
          : `${selectedCount} de ${options.length} categorias`

  function toggle(key: string) {
    onChange(excludedSet.has(key) ? excluded.filter((item) => item !== key) : [...excluded, key])
  }

  return (
    <div ref={ref} className={cx('relative', className)}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cx(
          'flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-left text-sm text-ink',
          'focus-visible:outline-2 focus-visible:outline-brand',
          selectedCount < options.length && 'border-brand',
        )}
      >
        <span className="truncate">{summary}</span>
        <span aria-hidden className="text-ink-3">▾</span>
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-64 rounded-lg border border-line bg-surface p-2 shadow-lg">
          <div className="mb-1 flex justify-between gap-2 px-1 text-xs">
            <button type="button" className="font-medium text-brand hover:underline" onClick={() => onChange([])}>
              Marcar todas
            </button>
            <button
              type="button"
              className="font-medium text-ink-3 hover:underline"
              onClick={() => onChange(options.map((option) => option.key))}
            >
              Limpar
            </button>
          </div>
          <ul className="max-h-64 overflow-y-auto">
            {options.map((option) => (
              <li key={option.key}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 text-sm text-ink hover:bg-surface-2">
                  <input
                    type="checkbox"
                    className="accent-brand"
                    checked={!excludedSet.has(option.key)}
                    onChange={() => toggle(option.key)}
                  />
                  <span className="truncate">{option.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
