import { redirect } from 'next/navigation'
import BlitzClient from '@/features/blitz/components/BlitzClient'
import Link from 'next/link'
import { ArrowRight, Zap } from 'lucide-react'
import { generateBlitzAiPack, getBlitzCards, getUserBlitzBestScore } from '@/app/actions'
import type { BlitzAiPackDraft } from '@/app/actions'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import BlitzShell from '@/features/blitz/components/BlitzShell'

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

    return (
      <BlitzShell>
        <div className="blitz-overview">
          <div className="blitz-ranking-sheet blitz-play-empty">
            <div className="g-window-bar" aria-hidden="true"><i /><i /><i /><span>Blitz</span></div>
            <div className="blitz-ranking-empty">
              <span className="g-num" data-tone="peach" aria-hidden="true"><Zap size={18} /></span>
              <h1>Blitz IA indisponível</h1>
              <p>{error}</p>
              <Link href="/blitz/play" className="g-pill g-pill--small" transitionTypes={navBackTransitionTypes}>
                Jogar modo padrão <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </BlitzShell>
    )
  }

  if (!cards || cards.length < 2 || !result.userId) {
    return (
      <BlitzShell>
        <div className="blitz-overview">
          <div className="blitz-ranking-sheet blitz-play-empty">
            <div className="g-window-bar" aria-hidden="true"><i /><i /><i /><span>Blitz</span></div>
            <div className="blitz-ranking-empty">
              <span className="g-num" data-tone="peach" aria-hidden="true"><Zap size={18} /></span>
              <h1>Cards insuficientes</h1>
              <p>Você precisa de pelo menos alguns cards para jogar Blitz. Explore packs ou complete atividades primeiro.</p>
              <Link href="/explore" className="g-pill g-pill--small" transitionTypes={navBackTransitionTypes}>
                Explorar packs <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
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
