/* TELA DE TESTE: mostra uma rota em 390 px. ?r=/courses&n=3 (n quadros, cada um rolado) */
import { Frames } from './Frames'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const q = await searchParams; return <Frames route={(q.r ?? '/home').split(',')} n={Number(q.n ?? 3)} w={Number(q.w ?? 390)} from={Number(q.y ?? 0)} /> }
