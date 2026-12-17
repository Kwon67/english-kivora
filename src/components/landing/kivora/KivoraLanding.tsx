import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Check, MessagesSquare, MonitorSmartphone, PenLine, RotateCcw } from 'lucide-react'
import JourneyMotion from '../JourneyMotion'
import LandingNavigation from '../LandingNavigation'
import LandingFAQ from '../LandingFAQ'
import LevelPath from './LevelPath'
import BlitzGame from './BlitzGame'
import HeroFlashcard from '../HeroFlashcard'
import PracticePreview from '../PracticePreview'
import TutorQuiz from './TutorQuiz'
import AppPhone from './AppPhone'
import HeroDemo from './HeroDemo'
import ListenWave from './ListenWave'
import ReviewDeck from './ReviewDeck'
import ModeChat from './ModeChat'
import FeatureStory from './FeatureStory'
import PhraseRows from './PhraseRows'
import ParallaxScene from './ParallaxScene'
import Scenery from './Scenery'
import RisingStatement from './RisingStatement'
import LandingMotion from './LandingMotion'
import HeaderMotion from './HeaderMotion'
import TutorFix from './TutorFix'
import ReviewClock from './review-clock/ReviewClock'
import MemoryCard from './MemoryCard'
import DayCards from './DayCards'
import Footer from './Footer'
import RiseWords from './RiseWords'
import LandingTracking from './LandingTracking'
import FactIcon, { type FactIconKind } from './FactIcon'
import LandingFlourishes from './LandingFlourishes'
import DrawCheck from './DrawCheck'
import styles from './KivoraLanding.module.css'
import { FREE_FEATURES, PRO_FEATURES, PRO_PLAN } from '@/features/billing/lib/proPlan'

const links = [
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#seu-caminho', label: 'Níveis' },
  { href: '#blitz', label: 'Blitz' },
  { href: '#precos', label: 'Preços' },
  { href: '#faq', label: 'Dúvidas' },
]

const faqs = [
  ['Preciso saber inglês para começar?', 'Você pode começar do zero, no A1, ou escolher seu nível.'],
  ['O que torna as revisões inteligentes?', 'Você indica o que lembrou. A Kivora usa seu histórico para trazer as palavras difíceis de volta mais cedo.'],
  ['Como funciona o tutor de IA?', 'Ele faz parte do Pro. Escolha uma situação e converse por texto ou voz, com dicas durante a conversa. O modo de voz depende do navegador.'],
  ['Quanto custa o Pro?', `${PRO_PLAN.priceLabel} ${PRO_PLAN.periodLabel}, no cartão. Libera o tutor de IA e o Blitz com IA, e você cancela quando quiser nas configurações.`],
  ['Funciona no celular?', 'Sim. Abra no navegador ou adicione a Kivora à tela inicial.'],
]

const facts: { value: string; label: string; icon: FactIconKind }[] = [
  { value: 'A1 → C2', label: 'seis níveis, do zero à fluência', icon: 'levels' },
  { value: 'Voz e texto', label: 'conversas com o tutor de IA no Pro', icon: 'voice' },
  { value: 'Revisão espaçada', label: 'cada palavra volta na hora certa', icon: 'review' },
  { value: 'Blitz', label: 'rodadas rápidas e ranking semanal', icon: 'blitz' },
  { value: 'Áudio', label: 'ouça cada frase antes de falar', icon: 'audio' },
  { value: 'R$ 0', label: 'plano gratuito para começar', icon: 'free' },
]

/** The one way in. Every signup button on the page reads the same and goes to the same place. */
const primaryLabel = 'Começar grátis'

function Cta({ id, tone = 'solid', at }: { id?: string; tone?: 'solid' | 'light'; at?: string }) {
  return (
    <Link id={id} href="/register" transitionTypes={['kivora-auth']} className={styles.cta} data-tone={tone} data-magnetic data-cta={at}>
      {primaryLabel}<ArrowUpRight size={18} strokeWidth={1.9} aria-hidden="true" />
    </Link>
  )
}

/** The same button again where a section ends, so the next step is always one tap away. */
function NextStep({ note, align = 'center' }: { note: string; align?: 'center' | 'start' }) {
  return (
    <div className={styles.nextStep} data-align={align} data-rise=".1">
      <Cta />
      <p>{note}</p>
    </div>
  )
}

function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.heroCopy} data-hero-copy>
        <a href="#blitz" className={styles.chip}><span className={styles.chipTag}>Novo</span>Blitz: o desafio semanal <ArrowRight size={14} aria-hidden="true" /></a>
        <h1 id="hero-title" data-split><RiseWords text="Aprenda inglês" /> <span className={styles.mark}><RiseWords text="conversando." from={2} /></span></h1>
        <p className={styles.heroLead}>Flashcards, revisão inteligente e um tutor de IA. {'Do\u00a0A1\u00a0ao\u00a0C2,\u00a0de\u00a0graça.'}</p>
        <div className={styles.heroActions} data-hero-actions>
          <Cta id="hero-signup" at="hero" />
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
          {facts.map((fact, index) => (
            <li key={fact.value} style={{ '--i': index } as CSSProperties}>
              <FactIcon kind={fact.icon} />
              <strong>{fact.value}</strong>
              <span>{fact.label}</span>
            </li>
          ))}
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
        { id: 'praticar', label: 'Praticar', icon: <PenLine className={styles.storyIcon} size={18} strokeWidth={1.7} aria-hidden="true" />, scene: 'dawn', window: 'Exercício rápido', title: 'Pratique fazendo, não decorando', text: 'Escolha, monte e relembre frases em exercícios curtos, com correção na hora.', demo: <PracticePreview /> },
        { id: 'revisar', label: 'Revisar', icon: <RotateCcw className={styles.storyIcon} size={18} strokeWidth={1.7} aria-hidden="true" />, scene: 'field', window: 'Revisão de hoje', title: 'As palavras difíceis voltam primeiro', text: 'Você diz o quanto lembrou e a revisão espaçada decide quando cada palavra volta.', demo: <HeroFlashcard /> },
        { id: 'conversar', label: 'Conversar', icon: <MessagesSquare className={styles.storyIcon} size={18} strokeWidth={1.7} aria-hidden="true" />, scene: 'lake', window: 'Tutor de IA', title: 'Converse sem medo de errar', text: 'Escolha uma situação e fale por voz ou texto. O tutor dá dicas durante a conversa.', demo: <TutorQuiz /> },
      ]} />
      <NextStep note="Pratique, revise e converse no mesmo lugar." />
    </section>
  )
}

function Memory() {
  return (
    <section id="revisao" className={styles.memory} aria-labelledby="memory-title">
      <div className={styles.memoryInner}>
        <div>
          <p className={styles.kicker} data-rise>Revisão espaçada</p>
          <h2 data-reveal-lines id="memory-title">Memória <em>perfeita</em> para cada palavra.</h2>
          <p data-rise=".1">Você diz o quanto lembrou. A Kivora traz de volta o que você está quase esquecendo, na hora certa.</p>
          <NextStep align="start" note="Flashcards e revisões no plano gratuito." />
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
        <p className={styles.kicker} data-rise>Sessões curtas</p>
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
        <p className={styles.kicker} data-rise>Inglês da vida real</p>
        <h2 data-reveal-lines id="phrases-title">Frases que você vai usar <em>amanhã.</em></h2>
      </div>
      <PhraseRows />
      <NextStep note="Frases com áudio, do A1 ao C2." />
    </section>
  )
}

function Levels() {
  return (
    <section id="seu-caminho" className={styles.split} aria-labelledby="levels-title">
      <div className={styles.splitCopy}>
        <p className={styles.kicker} data-rise>Do A1 ao C2</p>
        <h2 data-reveal-lines id="levels-title">Escolha seu nível e siga sua trilha.</h2>
        <p data-rise=".1">Explore as frases de cada etapa antes de criar a conta.</p>
      </div>
      <div className={styles.paperCard} data-rise=".15"><LevelPath /></div>
    </section>
  )
}

function Blitz() {
  return (
    <section id="blitz" className={styles.blitz} aria-labelledby="blitz-title">
      <ParallaxScene className={styles.blitzScene}><Scenery name="dusk" /></ParallaxScene>
      <div className={styles.blitzCopy}>
        <p data-blitz-line className={styles.kicker}>Desafio semanal</p>
        <h2 data-blitz-word id="blitz-title" className={styles.blitzWord}>Blitz</h2>
        <p data-blitz-line>Rodadas rápidas de inglês valendo pontos no ranking da semana. Jogue uma prévia aqui mesmo.</p>
      </div>
      <div data-blitz-card className={styles.blitzCard}>
        <BlitzGame />
        <p className={styles.demoNote}>Prévia: os pontos não entram no ranking.</p>
      </div>
      <div data-blitz-line className={`${styles.inlineLinks} ${styles.blitzCta}`}>
        <Cta tone="light" />
        <span className={styles.inlineNote}>Crie a conta e entre no ranking.</span>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="recursos" className={styles.features} aria-labelledby="features-title">
      <div className={styles.featuresHead}>
        <p className={styles.kicker} data-rise>Recursos</p>
        <h2 data-reveal-lines id="features-title">Do jeito que você estuda.</h2>
        <Cta />
      </div>
      <div className={styles.featureGrid}>
        <article data-feature>
          <h3>Vira app no celular</h3>
          <p>Adicione a Kivora à tela inicial e pratique como num aplicativo.</p>
          <AppPhone />
        </article>
        <article data-feature>
          <h3>Ouça antes de falar</h3>
          <p>As frases têm áudio para treinar o ouvido e a pronúncia.</p>
          <ListenWave />
        </article>
        <article data-feature>
          <h3>Revisões que se adaptam</h3>
          <p>Marque De novo, Difícil, Lembrei ou Fácil, e o intervalo muda pra você.</p>
          <ReviewDeck />
        </article>
        <article data-feature>
          <h3>Do seu jeito</h3>
          <p>Converse com o tutor por voz ou por texto, no ritmo que preferir.</p>
          <ModeChat />
        </article>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="precos" className={styles.pricing} aria-labelledby="pricing-title">
      <div className={styles.pricingHead}>
        <p className={styles.kicker} data-rise>Preços</p>
        <h2 data-reveal-lines id="pricing-title">Comece grátis. <em>Converse</em> no Pro.</h2>
        <p data-rise=".1">Estude todo dia sem pagar nada. Quando quiser praticar conversação, o Pro libera a IA.</p>
      </div>
      <div className={styles.plans} data-plans>
        <article className={styles.plan} data-plan="free" aria-labelledby="plan-free">
          <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /><span>kivora · grátis</span></div>
          <h3 id="plan-free">Grátis</h3>
          <p className={styles.planPrice}><span>R$ 0</span> para sempre</p>
          <p className={styles.planLead}>Tudo para estudar um pouco todo dia.</p>
          <ul className={styles.planList}>
            {FREE_FEATURES.map((feature, index) => <li key={feature} style={{ '--i': index } as CSSProperties}><DrawCheck />{feature}</li>)}
          </ul>
          <Cta at="pricing-free" />
        </article>
        <article className={styles.plan} data-plan="pro" aria-labelledby="plan-pro">
          <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /><span>kivora · pro</span></div>
          <h3 id="plan-pro">Pro <span className={styles.chipTag}>Com IA</span></h3>
          <p className={styles.planPrice}><span>{PRO_PLAN.priceLabel}</span> {PRO_PLAN.periodLabel}</p>
          <p className={styles.planLead}>Tudo do grátis, mais:</p>
          <ul className={styles.planList}>
            {PRO_FEATURES.map((feature, index) => (
              <li key={feature.title} style={{ '--i': index } as CSSProperties}><DrawCheck /><span><strong>{feature.title}.</strong> {feature.text}</span></li>
            ))}
          </ul>
          <Link href="/pro" className={styles.cta} data-tone="light" data-magnetic data-cta="pricing-pro">
            Assinar o Pro<ArrowUpRight size={18} strokeWidth={1.9} aria-hidden="true" />
          </Link>
          <p className={styles.planNote}>Pagamento pelo Abacate Pay. O Kivora não vê nem guarda seu cartão. Cancele quando quiser.</p>
        </article>
      </div>
    </section>
  )
}

function Questions() {
  return (
    <section id="faq" className={styles.split} aria-labelledby="faq-title">
      <div className={styles.splitCopy}>
        <p className={styles.kicker} data-rise>Dúvidas</p>
        <h2 data-reveal-lines id="faq-title">Perguntas frequentes</h2>
      </div>
      <LandingFAQ items={faqs} />
    </section>
  )
}

function FinalCall() {
  return (
    <section id="comece" className={styles.final} aria-labelledby="final-title">
      <ParallaxScene className={styles.finalScene}><Scenery name="dawn" /></ParallaxScene>
      <div className={`${styles.finalInner} ${styles.finalWindow}`} data-final-window>
        <div className={styles.windowBar} aria-hidden="true"><i /><i /><i /></div>
        <p className={styles.kicker}>Comece hoje</p>
        <h2 data-reveal-lines id="final-title">Seu próximo <em lang="en" data-hello>{'hello'.split('').map((letter, index) => <span key={index} style={{ '--i': index } as CSSProperties}>{letter}</span>)}</em><i className={styles.helloCaret} aria-hidden="true" /> começa aqui.</h2>
        <p>Comece grátis com flashcards, trilhas, Blitz e acompanhamento do seu progresso.</p>
        <div className={styles.finalActions} data-final-actions>
          <Cta at="final" />
          <Link href="/login" transitionTypes={['kivora-auth']} className={styles.ghost}>Já tenho conta</Link>
        </div>
        <ul className={styles.finalPoints}>
          {['Plano gratuito', 'Do A1 ao C2', 'No navegador e no celular'].map(point => (
            <li key={point}><Check size={16} strokeWidth={2.2} aria-hidden="true" />{point}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function KivoraLanding({ fontClasses }: { fontClasses: string }) {
  return (
    <JourneyMotion fontClasses={fontClasses} sectionMotion={false}>
      <div className={styles.root}>
        <LandingNavigation links={links} headerClassName={styles.header} navClassName={styles.nav} />
        <main id="main-content" className={styles.main}>
          <Hero />
          <ReviewClock><NextStep note="Flashcards e revisões no plano gratuito." /></ReviewClock>
          <TutorFix />
          <Proof />
          <HowItWorks />
          <Memory />
          <Phrases />
          <Day />
          <Levels />
          <Blitz />
          <Features />
          <Pricing />
          <Questions />
          <FinalCall />
        </main>
        <Footer />
        <LandingMotion />
        <LandingFlourishes />
        <HeaderMotion />
        <LandingTracking />
      </div>
    </JourneyMotion>
  )
}
