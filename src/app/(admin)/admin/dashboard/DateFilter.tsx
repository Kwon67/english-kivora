'use client'

import { usePathname, useSearchParams } from 'next/navigation'

export default function DateFilter({ value }: { value: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const otherParams = [...searchParams].filter(([name]) => name !== 'date')
  const action = `${pathname}#desempenho`

  const hiddenFields = otherParams.map(([name, param], index) => (
    <input key={`${name}-${index}`} type="hidden" name={name} value={param} />
  ))

  return (
    <div className="ka-filter">
      <form action={action} method="get" className="gm-date-filter">
        {hiddenFields}
        <label className="gm-label" htmlFor="admin-day">Ver as lições de um dia</label>
        <input key={value} id="admin-day" name="date" type="date" defaultValue={value} required className="gm-field" />
        <button type="submit" className="g-pill g-pill--ghost g-pill--small">Filtrar</button>
      </form>
      {value && (
        <form action={action} method="get">
          {hiddenFields}
          <button type="submit" className="gm-link">Limpar data</button>
        </form>
      )}
    </div>
  )
}
