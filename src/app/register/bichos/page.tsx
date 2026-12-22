/* TELA DE TESTE: 12 personagens no círculo (parado e no meio do gesto) e no carregamento */
import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import WaitingScene from '@/components/loading/WaitingScene'
import { KIVORA_CHARACTERS } from '@/features/profile/characters/characters'
import { Life } from './Life'
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams
  const list = q.de ? KIVORA_CHARACTERS.slice(Number(q.de), Number(q.de) + Number(q.n ?? 4)) : KIVORA_CHARACTERS
  return <div aria-hidden className="gm" style={{ width: '100%', padding: 24, display: 'grid', gridTemplateColumns: `repeat(${q.cena ? 4 : 6}, 1fr)`, gap: 24, marginTop: 0 }}>
    {list.map(c => <div key={c.id} style={{ marginTop: 0 }}>{q.cena ? <WaitingScene character={c.id} /> : <Life still={!!q.parado}><CharacterAvatar character={c.id} /></Life>}</div>)}
  </div>
}
