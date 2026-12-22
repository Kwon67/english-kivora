/* TELA DE TESTE: ?f=/admin/packs~Importar~y500,/admin/members&w=390 */
import { Frames } from './Frames'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const q = await searchParams; return <Frames frames={(q.f ?? '/admin/dashboard').split(',')} w={Number(q.w ?? 390)} /> }
