/* TELA DE TESTE */
import Display from '@/components/ui/Display'
import ReturnTimeline from '@/features/review/components/ReturnTimeline'
import ScoreScene from '@/components/scenes/ScoreScene'
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist'
import OnboardingWelcomeBanner from '@/components/onboarding/OnboardingWelcomeBanner'
import NavWayfindingHint from '@/components/navigation/NavWayfindingHint'
const p = ['Can you help me?', 'I am running late', 'See you tomorrow', 'How was your day?', 'I would like a coffee, please', 'Where is the station?', 'It depends', 'Keep the change', 'Nice to meet you']
const m = [10, 1440, 1440, 1440, 1440, 4320, 5760, 5760, 20000]
export default function P() {
  return <div className="gm" data-granola="review"><header><p className="gm-eyebrow">Sessão concluída</p><Display>Bom <em>trabalho.</em></Display><p className="gm-sub">9 respostas salvas. As próximas voltam no momento certo.</p><div className="gm-actions"><a className="g-pill" href="/today">Praticar em contexto</a></div></header>
    <NavWayfindingHint /><OnboardingChecklist variant="panel" showTertiary /><OnboardingWelcomeBanner dailyGoalMinutes={10} levelSource="placement" placementConfidence={80} starterPackName="Cumprimentos e cortesia" starterPackHref="/play/1" />
    <ReturnTimeline returns={p.map((phrase, i) => ({ cardId: String(i), phrase, minutes: m[i] }))} />
    <ScoreScene value={88} title="Precisão da rodada" note="7 acertos em 8 respostas." celebrate facts={[{ label: 'Acertos', value: 7 }, { label: 'Erros', value: 1 }, { label: 'Melhor sequência', value: 6 }]} />
    <ScoreScene value={64} title="Seu resultado" note="Para passar: 80% no total e 60% em cada formato." mark={80} facts={[{ label: 'Acertos', value: '16 de 25' }, { label: 'Erros', value: 9 }]} /></div>
}
