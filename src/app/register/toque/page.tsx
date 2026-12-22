/* TELA DE TESTE: mede e fotografa um toque. */
import { Toque } from './Toque'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <Toque q={await searchParams} /> }
