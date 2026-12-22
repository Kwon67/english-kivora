'use client'
/* TELA DE TESTE: a cena do dia com lista que muda no meio (caso=muda) ou script atrasado (caso=tarde). */
import { useEffect, useState } from 'react'
import Nova from '@/features/home/components/DayScene'
import Velha from './Velha'
import type { DayPath } from '@/features/home/lib/dayPath'
const s = (key: string, state: 'done' | 'now' | 'next', kind: 'study' | 'end' = 'study') => ({ key, name: key, state, kind })
const A = { stops: [s('reviewed', 'done'), s('licao1', 'done'), s('due', 'now'), s('licao2', 'next'), s('licao3', 'next'), s('end', 'next', 'end')], reached: 2, done: false } as DayPath
const B = { stops: [s('reviewed', 'done'), s('licao1', 'done'), s('due', 'now'), s('licao3', 'next'), s('licao2', 'next'), s('end', 'next', 'end')], reached: 2, done: false } as DayPath
const C = { stops: [s('reviewed', 'done'), s('licao1', 'done'), s('due', 'done'), s('licao2', 'now'), s('licao3', 'next'), s('end', 'next', 'end')], reached: 3, done: false } as DayPath
export default function Teste({ velha, caso }: { velha: boolean; caso: string }) {
  const [path, setPath] = useState(A)
  useEffect(() => {
    const plan = caso === 'muda' ? [[1200, B], [2000, A], [2800, B]] as const : caso === 'avanca' ? [[1200, C]] as const : []
    const timers = plan.map(([ms, next]) => setTimeout(() => setPath(next), ms))
    return () => timers.forEach(clearTimeout)
  }, [caso])
  const Cena = velha ? Velha : Nova
  return <Cena path={path} time="morning" label="Seu dia"><div className="k-next"><span className="k-next-tag">Agora</span><p>chão</p></div></Cena>
}
