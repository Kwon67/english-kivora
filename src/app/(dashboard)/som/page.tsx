/* TELA DE TESTE: congela a resposta em vários instantes. Nunca vai pra main. */
import Lab from './Lab'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const q = await searchParams; return <Lab q={q} /> }
