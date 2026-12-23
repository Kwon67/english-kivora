/* TELA DE TESTE: ?f=/admin/packs~Importar~y500,/admin/members&w=390 */
import { Frames } from './Frames'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { const q = await searchParams; return <Frames frames={(q.f ?? '/admin/dashboard').split(',')} w={(q.w ?? '390').split(',').map(Number)} h={(q.h ?? '').split(',').filter(Boolean).map(Number)} /> }
