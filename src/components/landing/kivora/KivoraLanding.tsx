import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Keyboard, Mic, MonitorSmartphone } from 'lucide-react'
import JourneyMotion from '../JourneyMotion'
import LandingNavigation from '../LandingNavigation'
import LandingFAQ from '../LandingFAQ'
import LevelExplorer from '../LevelExplorer'
import BlitzPreview from '../BlitzPreview'
import HeroFlashcard from '../HeroFlashcard'
import PracticePreview, { ConversationPreview } from '../PracticePreview'
import BrandMark from '@/components/ui/BrandMark'
import type { CSSProperties } from 'react'
import HeroDemo from './HeroDemo'
import FeatureStory from './FeatureStory'
import PhraseRows from './PhraseRows'
import ParallaxScene from './ParallaxScene'
import Scenery from './Scenery'
import RisingStatement from './RisingStatement'
import LandingMotion from './LandingMotion'
import TutorFix from './TutorFix'
import MemoryCard from './MemoryCard'
import DayCards from './DayCards'
import PerfProbe from './PerfProbe'
import styles from './KivoraLanding.module.css'

const links = [
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#seu-caminho', label: 'Níveis' },
  { href: '#blitz', label: 'Blitz' },
  { href: '#faq', label: 'Dúvidas' },
]

const faqs = [
  ['Preciso saber inglês para começar?', 'Você pode começar do zero, no A1, ou escolher seu nível.'],
  ['O que torna as revisões inteligentes?', 'Você indica o que lembrou. A Kivora usa seu histórico para trazer as palavras difíceis de volta mais cedo.'],
  ['Como funciona o tutor de IA?', 'Escolha uma situação e converse por texto ou voz. O tutor dá dicas durante a conversa. O modo de voz depende do navegador.'],
  ['Posso assinar o Pro agora?', 'Por enquanto, os novos cadastros são pelo plano gratuito.'],
  ['Funciona no celular?', 'Sim. Abra no navegador ou adicione a Kivora à tela inicial.'],
]

const facts = [
  { value: 'A1 → C2', label: 'seis níveis, do zero à fluência' },
  { value: 'Voz e texto', label: 'conversas com o tutor de IA' },
  { value: 'Revisão espaçada', label: 'cada palavra volta na hora certa' },
  { value: 'Blitz', label: 'rodadas rápidas e ranking semanal' },
  { value: 'Áudio', label: 'ouça cada frase antes de falar' },
  { value: 'R$ 0', label: 'plano gratuito para começar' },
]

function Cta({ id, children, tone = 'solid' }: { id?: string; children: React.ReactNode; tone?: 'solid' | 'light' }) {
  return (
    <Link id={id} href="/register" transitionTypes={['kivora-auth']} className={styles.cta} data-tone={tone} data-magnetic>
      {children}<ArrowUpRight size={18} strokeWidth={1.9} aria-hidden="true" />
    </Link>
  )
}

/** Words that rise out of their own line on first paint. Plain CSS, so the title shows up without waiting for scripts. */
function RiseWords({ text, from = 0 }: { text: string; from?: number }) {
  const words = text.split(' ')
  return words.map((word, index) => (
    <span key={index}>
      <span className={styles.riseWord}><span style={{ '--i': from + index } as React.CSSProperties}>{word}</span></span>
      {index < words.length - 1 && ' '}
    </span>
  ))
}

function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.heroCopy} data-hero-copy>
        <a href="#blitz" className={styles.chip}><span className={styles.chipTag}>Novo</span>Blitz: o desafio semanal <ArrowRight size={14} aria-hidden="true" /></a>
        <h1 id="hero-title" data-split><RiseWords text="Aprenda inglês" /> <span className={styles.mark}><RiseWords text="conversando." from={2} /></span></h1>
        <p className={styles.heroLead}>Flashcards, revisão inteligente e um tutor de IA. Do A1 ao C2, de graça.</p>
        <div className={styles.heroActions} data-hero-actions>
          <Cta id="hero-signup">Começar grátis</Cta>
          <p className={styles.heroNote}><MonitorSmartphone size={16} strokeWidth={1.6} aria-hidden="true" /> No navegador e no celular</p>
        </div>
      </div>
      <figure className={styles.heroArt} data-hero-art><HeroDemo /></figure>
    </section>
  )
}

function Proof() {
  return (
    <>
      <RisingStatement>Para quem quer falar.</RisingStatement>
      <section className={styles.band} aria-labelledby="band-title">
        <h2 id="band-title">Tudo que você precisa pra destravar o inglês</h2>
        <ul className={styles.facts} data-facts>
          {facts.map(fact => <li key={fact.value}><strong>{fact.value}</strong><span>{fact.label}</span></li>)}
        </ul>
      </section>
    </>
  )
}

function HowItWorks() {
  return (
    <section id="como-funciona" className={styles.how} aria-labelledby="how-title">
      <h2 data-reveal-lines id="how-title">A Kivora te acompanha antes, durante e depois de cada prática.</h2>
      <FeatureStory steps={[
        { id: 'praticar', label: 'Praticar', scene: 'dawn', window: 'Exercício rápido', title: 'Pratique fazendo, não decorando', text: 'Escolha, monte e relembre frases em exercícios curtos, com correção na hora.', demo: <PracticePreview /> },
        { id: 'revisar', label: 'Revisar', scene: 'field', window: 'Revisão de hoje', title: 'As palavras difíceis voltam primeiro', text: 'Você diz o quanto lembrou e a revisão espaçada decide quando cada palavra volta.', demo: <HeroFlashcard /> },
        { id: 'conversar', label: 'Conversar', scene: 'lake', window: 'Tutor de IA', title: 'Converse sem medo de errar', text: 'Escolha uma situação e fale por voz ou texto. O tutor dá dicas durante a conversa.', demo: <ConversationPreview /> },
      ]} />
    </section>
  )
}

function Memory() {
  return (
    <section id="revisao" className={styles.memory} aria-labelledby="memory-title">
      <div className={styles.memoryInner}>
        <div>
          <p className={styles.kicker}>Revisão espaçada</p>
          <h2 data-reveal-lines id="memory-title">Memória <em>perfeita</em> para cada palavra.</h2>
          <p>Você diz o quanto lembrou. A Kivora traz de volta o que você está quase esquecendo, na hora certa.</p>
        </div>
        <MemoryCard />
      </div>
    </section>
  )
}

function Day() {
  return (
    <section id="seu-dia" className={styles.day} aria-labelledby="day-title">
      <div className={styles.dayHead}>
        <p className={styles.kicker}>Sessões curtas</p>
        <h2 data-reveal-lines id="day-title">Inglês em qualquer <em>brecha</em> do dia.</h2>
      </div>
      <DayCards />
    </section>
  )
}

function Phrases() {
  return (
    <section id="frases" className={styles.phraseSection} aria-labelledby="phrases-title">
      <div className={styles.phraseHead}>
        <p className={styles.kicker}>Inglês da vida real</p>
        <h2 data-reveal-lines id="phrases-title">Frases que você vai usar <em>amanhã.</em></h2>
      </div>
      <PhraseRows />
    </section>
  )
}

function Levels() {
  return (
    <section id="seu-caminho" className={styles.split} aria-labelledby="levels-title">
      <div className={styles.splitCopy}>
        <p className={styles.kicker}>Do A1 ao C2</p>
        <h2 data-reveal-lines id="levels-title">Escolha seu nível e siga sua trilha.</h2>
        <p>Explore as frases de cada etapa antes de criar a conta.</p>
      </div>
      <div className={styles.paperCard}><LevelExplorer /></div>
    </section>
  )
}

function Blitz() {
  return (
    <section id="blitz" className={styles.blitz} aria-labelledby="blitz-title">
      <ParallaxScene className={styles.blitzScene}><Scenery name="dusk" /></ParallaxScene>
      <div className={styles.blitzCopy}>
        <p className={styles.kicker}>Desafio semanal</p>
        <h2 id="blitz-title" className={styles.blitzWord}>Blitz</h2>
        <p>Rodadas rápidas de inglês valendo pontos no ranking da semana. Jogue uma prévia aqui mesmo.</p>
        <div className={styles.inlineLinks}>
          <Cta tone="light">Criar conta para jogar</Cta>
          <Link href="/blitz" transitionTypes={['kivora-auth']} className={styles.textLink}>Abrir o Blitz <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className={styles.blitzCard}>
        <BlitzPreview />
        <p className={styles.demoNote}>Prévia sem pontos no ranking.</p>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="recursos" className={styles.features} aria-labelledby="features-title">
      <div className={styles.featuresHead}>
        <p className={styles.kicker}>Recursos</p>
        <h2 data-reveal-lines id="features-title">Do jeito que você estuda.</h2>
        <Cta>Começar grátis</Cta>
      </div>
      <div className={styles.featureGrid}>
        <article>
          <h3>Vira app no celular</h3>
          <p>Adicione a Kivora à tela inicial e pratique como num aplicativo.</p>
          <div className={styles.visualPhone}><span><Image src="/brand/kivora-mark.svg" alt="" width={44} height={52} unoptimized /></span></div>
        </article>
        <article>
          <h3>Ouça antes de falar</h3>
          <p>As frases têm áudio para treinar o ouvido e a pronúncia.</p>
          <div className={styles.visualWave}>{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ height: `${18 + ((index * 37) % 62)}%` }} />)}</div>
        </article>
        <article>
          <h3>Revisões que se adaptam</h3>
          <p>Marque De novo, Difícil, Lembrei ou Fácil, e o intervalo muda pra você.</p>
          <div className={styles.visualGrades}><span>De novo</span><span>Difícil</span><span data-on>Lembrei</span><span>Fácil</span></div>
        </article>
        <article>
          <h3>Do seu jeito</h3>
          <p>Converse com o tutor por voz ou por texto, no ritmo que preferir.</p>
          <div className={styles.visualModes}><span><Mic size={18} strokeWidth={1.7} /> Falar</span><span><Keyboard size={18} strokeWidth={1.7} /> Digitar</span></div>
        </article>
      </div>
    </section>
  )
}

function Questions() {
  return (
    <section id="faq" className={styles.split} aria-labelledby="faq-title">
      <div className={styles.splitCopy}>
        <p className={styles.kicker}>Dúvidas</p>
        <h2 data-reveal-lines id="faq-title">Perguntas frequentes</h2>
      </div>
      <LandingFAQ items={faqs} />
    </section>
  )
}

function FinalCall() {
  return (
    <section id="precos" className={styles.final} aria-labelledby="final-title">
      <ParallaxScene className={styles.finalScene}><Scenery name="dawn" /></ParallaxScene>
      <div className={`${styles.finalInner} ${styles.finalWindow}`} data-final-window>
        <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /></div>
        <h2 data-reveal-lines id="final-title">Seu próximo <em lang="en">hello</em> começa aqui.</h2>
        <p>Plano gratuito com flashcards, tutor de IA, Blitz e acompanhamento do seu progresso.</p>
        <div className={styles.finalActions}>
          <Cta>Começar grátis</Cta>
          <Link href="/login" transitionTypes={['kivora-auth']} className={styles.ghost}>Já tenho conta</Link>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  const year = new Date().getUTCFullYear()
  return (
    <footer className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.footerBrand}>
          <BrandMark compact tone="light" />
          <p>Inglês do A1 ao C2, praticado todo dia.</p>
        </div>
        <nav aria-label="Rodapé" className={styles.footerCols}>
          <div><p>Produto</p><a href="#como-funciona">Como funciona</a><a href="#seu-caminho">Níveis</a><a href="#blitz">Blitz</a><a href="#precos">Plano gratuito</a></div>
          <div><p>Conta</p><Link href="/login" transitionTypes={['kivora-auth']}>Entrar</Link><Link href="/register" transitionTypes={['kivora-auth']}>Criar conta</Link></div>
          <div><p>Kivora</p><Link href="/contato">Contato</Link><Link href="/privacy">Privacidade</Link><Link href="/terms">Termos de uso</Link></div>
        </nav>
      </div>
      <div className={styles.footerBottom}><span>© {year} Kivora English</span><span>Feito no Brasil</span></div>
      <p className={styles.footerGiant} data-footer-giant aria-hidden="true">{Array.from('Kivora', (letter, index) => <span key={index} style={{ '--from': `${(index * 8 / 1.4).toFixed(2)}%`, '--to': `${((index * .08 + 1) / 1.4 * 100).toFixed(2)}%` } as CSSProperties}>{letter}</span>)}</p>
    </footer>
  )
}

export default function KivoraLanding({ fontClasses }: { fontClasses: string }) {
  return (
    <JourneyMotion fontClasses={fontClasses}>
      <div className={styles.root}>
        <LandingNavigation links={links} headerClassName={styles.header} navClassName={styles.nav} />
        <main id="main-content" className={styles.main}>
          <Hero />
          <TutorFix />
          <Proof />
          <HowItWorks />
          <Memory />
          <Phrases />
          <Day />
          <Levels />
          <Blitz />
          <Features />
          <Questions />
          <FinalCall />
        </main>
        <Footer />
        <LandingMotion />
        <PerfProbe />
      </div>
    </JourneyMotion>
  )
}
