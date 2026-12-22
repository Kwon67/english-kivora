/* TELA DE TESTE: cada exercício em cada estado. ?m=typing&s=wrong&c=blitz */
import Play from './Play'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const q = await searchParams; return <Play m={q.m ?? 'typing'} s={q.s ?? 'idle'} c={q.c ?? 'play'} f={q.en ? [q.en, q.pt] : null} r={q.r ?? ''} /> }
