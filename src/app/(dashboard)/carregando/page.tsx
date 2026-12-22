import Link from 'next/link'
import WaitingScene from '@/components/loading/WaitingScene'
import '@/components/loading/waiting.css'
import { KIVORA_CHARACTERS, isKivoraCharacterId } from '@/features/profile/characters/characters'

/** Só pra olhar o carregamento parado na tela, com cada animal. Esta rota nunca vai pra main. */
export default async function Page({ searchParams }: { searchParams: Promise<{ animal?: string }> }) {
  const { animal } = await searchParams
  const character = isKivoraCharacterId(animal) ? animal : 'panda'
  return (
    <>
      <nav aria-label="Animais" style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 14px', justifyContent: 'center', position: 'relative', zIndex: 2, fontSize: 13 }}>
        {KIVORA_CHARACTERS.map(({ id, name }) => (
          <Link key={id} href={`/carregando?animal=${id}`} scroll={false} style={{ padding: '4px 0', color: '#40552f', fontWeight: id === character ? 700 : 400, textDecoration: id === character ? 'underline' : 'none', textUnderlineOffset: 4 }}>{name}</Link>
        ))}
        {['home', 'review', 'history', 'settings'].map((t) => <Link key={t} prefetch={false} href={`/${t}?slow=9000`}>lento {t}</Link>)}
      </nav>
      <div className="k-loading" key={character}><WaitingScene character={character} /></div>
    </>
  )
}
