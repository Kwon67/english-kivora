/* TELA DE TESTE */
import Display from '@/components/ui/Display'
import ReturnTimeline from '@/features/review/components/ReturnTimeline'
const p = ['Can you help me?', 'I am running late', 'See you tomorrow', 'How was your day?', 'I would like a coffee, please', 'Where is the station?', 'It depends', 'Keep the change', 'Nice to meet you']
const m = [10, 1440, 1440, 1440, 1440, 4320, 5760, 5760, 20000]
export default function P() {
  return <div className="gm" data-granola="review"><header><p className="gm-eyebrow">Sessão concluída</p><Display>Bom <em>trabalho.</em></Display><p className="gm-sub">9 respostas salvas. As próximas voltam no momento certo.</p><div className="gm-actions"><a className="g-pill" href="/today">Praticar em contexto</a></div></header>
    <ReturnTimeline returns={p.map((phrase, i) => ({ cardId: String(i), phrase, minutes: m[i] }))} /></div>
}
