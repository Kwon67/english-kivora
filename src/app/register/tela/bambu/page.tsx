/* eslint-disable */
// @ts-nocheck
import '@/app/(dashboard)/home/home.css'
import { DashboardLayoutWrapper } from '@/components/layout/DashboardLayoutWrapper'
import HomeMotion from '@/features/home/components/HomeMotion'
import BambooLevels from '@/features/explore/components/BambooLevels'
import BambooPlay from '@/features/explore/components/BambooPlay'
import { getBambooProgress } from '@/features/explore/lib/bambooProgress'
import { Tap } from './Tap'
export const dynamic = 'force-dynamic'
export default async function Tela({ searchParams }) {
  const q = await searchParams
  if (q.phone) return <div style={{ background: '#ddd', display: 'flex', gap: 20, padding: 10 }}>{q.phone.split('|').map((u, i) => <iframe key={i} src={'/register/tela/bambu?' + u} style={{ width: 390, height: 844, border: 0, background: '#fff' }} />)}</div>
  const order = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], lv = q.l ?? 'A1'
  const bamboo = getBambooProgress({ currentLevel: lv === 'fim' ? 'C2' : lv, passedLevels: new Set(lv === 'fim' ? order : order.slice(0, order.indexOf(lv))), doneCount: 4, totalCount: 48, phrasesStudied: q.p ? Number(q.p) : lv === 'A1' ? 12 : 50, phrasesTotal: 100 })
  return <DashboardLayoutWrapper>
    <main id="main-content" className="relative isolate mx-auto w-full min-w-0 bg-bg-primary font-body text-brand-dark"><div className="learning-home">
      <HomeMotion>
        <section className="gc-card kh-bamboo" data-kh-block>
          <div className="kh-bamboo-text">
            <div className="gm-section-head"><h2 id="kh-bamboo-title">Seu bambu</h2><span className="gm-head-meta">{bamboo.complete ? 'Topo' : `Nível ${bamboo.currentLevel}`}</span></div>
            <p className="gm-note">Cada nível que você conclui pinta o bambu de verde. O Bambu já subiu para te esperar: toque para balançar.</p>
          </div>
          <BambooPlay><BambooLevels progress={bamboo} /></BambooPlay>
        </section>
      </HomeMotion>
      {q.tap ? <Tap rate={Number(q.tap)} secs={Number(q.secs ?? 8)} /> : null}
    </div></main>
  </DashboardLayoutWrapper>
}
