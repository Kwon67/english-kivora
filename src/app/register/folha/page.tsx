/* TELA DE TESTE: folha de contato dos instantes de /som. ?m=mc&s=right&t=0,.05&y=100&h=480&z=1 */
import Folha from './Folha'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) { return <Folha q={await searchParams} /> }
