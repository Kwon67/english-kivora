import { redirect } from 'next/navigation'
import BlitzClient from '@/features/blitz/components/BlitzClient'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { generateBlitzAiPack, getBlitzCards, getUserBlitzBestScore } from '@/app/actions'
import type { BlitzAiPackDraft } from '@/app/actions'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import Display from '@/components/ui/Display'
import BlitzShell from '@/features/blitz/components/BlitzShell'
import ProLock from '@/features/billing/components/ProLock'
import { PRO_REQUIRED_ERROR } from '@/features/billing/lib/proGate'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function BlitzPlayPage({
  searchParams,
}: {
  searchParams?: Promise<{ mode?: string }>
}) {
  const params = await searchParams
  const isAiMode = params?.mode === 'ai'

  // Os dois modos agora se guiam pelo nível do usuário, então nada de dificuldade vem pela URL.
  // Link antigo com `?level=B1` continua abrindo a partida: o parâmetro é simplesmente ignorado,
  // e o nível do perfil decide — que é justamente o que ele deveria ter feito desde o começo.
  const result = isAiMode ? await generateBlitzAiPack(32) : await getBlitzCards(40)
  const { cards, error } = result
  const aiResult = isAiMode
    ? result as Awaited<ReturnType<typeof generateBlitzAiPack>>
    : null
  const aiPack: BlitzAiPackDraft | null =
    aiResult?.pack ?? null
  const personalBest = await getUserBlitzBestScore()

  if (error) {
    if (!isAiMode) {
      redirect('/blitz')
    }

    if (error === PRO_REQUIRED_ERROR) {
      return (
        <BlitzShell>
          <div className="gm">
            <ProLock feature="blitz" backHref="/blitz/play" backLabel="Jogar o modo padrão" />
          </div>
        </BlitzShell>
      )
    }

    return (
      <BlitzShell>
        <div className="blitz-overview">
          <div className="blitz-intro blitz-play-empty">
              <Display base="blitz-display">Blitz IA <em>indisponível.</em></Display>
              <p className="blitz-sub">{error}</p>
              <Link href="/blitz/play" className="g-pill blitz-play-cta" transitionTypes={navBackTransitionTypes}>
                Jogar modo padrão <ArrowRight size={16} aria-hidden="true" />
              </Link>
          </div>
        </div>
      </BlitzShell>
    )
  }

  if (!cards || cards.length < 2 || !result.userId) {
    return (
      <BlitzShell>
        <div className="blitz-overview">
          <div className="blitz-intro blitz-play-empty">
              <Display base="blitz-display">Faltam <em>frases.</em></Display>
              <p className="blitz-sub">O Blitz precisa de algumas frases para montar a partida. Conclua uma lição ou escolha uma coleção.</p>
              <Link href="/explore" className="g-pill blitz-play-cta" transitionTypes={navBackTransitionTypes}>
                Explorar coleções <ArrowRight size={16} aria-hidden="true" />
              </Link>
          </div>
        </div>
      </BlitzShell>
    )
  }

  return (
    <BlitzClient
      key={result.userId}
      userId={result.userId}
      cards={cards}
      newCardIds={'newCardIds' in result ? result.newCardIds : undefined}
      personalBest={personalBest}
      source={isAiMode ? 'ai' : 'standard'}
      aiPack={aiPack}
    />
  )
}
