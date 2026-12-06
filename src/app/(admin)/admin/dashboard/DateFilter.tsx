'use client'

import { usePathname, useSearchParams } from 'next/navigation'

export default function DateFilter({ value }: { value: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const otherParams = [...searchParams].filter(([name]) => name !== 'date')

  const hiddenFields = otherParams.map(([name, param], index) => (
    <input key={`${name}-${index}`} type="hidden" name={name} value={param} />
  ))

  return (
    <div className="gm-admin-filter">
      <form action={pathname} method="get">
        {hiddenFields}
        <label>
          <span className="gm-admin-label">Data do desempenho</span>
          <input key={value} name="date" type="date" aria-label="Filtrar desempenho por data" defaultValue={value} required className="gm-admin-field" />
        </label>
        <button type="submit" className="g-pill g-pill--ghost g-pill--small">Filtrar</button>
      </form>
      {value && (
        <form action={pathname} method="get">
          {hiddenFields}
          <button type="submit" className="gm-link">Limpar</button>
        </form>
      )}
    </div>
  )
}
