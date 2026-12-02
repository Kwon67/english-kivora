import Link from 'next/link'
import layout from './LandingSpread.module.css'
import Image from 'next/image'
import { ArrowRight, ArrowUpRight, BookOpen, Layers2, MessagesSquare } from 'lucide-react'
import LandingFAQ from './LandingFAQ'
import LandingNavigation from './LandingNavigation'
import LandingFooter from './LandingFooter'
import LevelExplorer from './LevelExplorer'
import PracticePreview from './PracticePreview'
import styles from './MindmarketLanding.module.css'
import HeroFlashcard from './HeroFlashcard'
import JourneyMotion from './JourneyMotion'
import BlitzPreview from './BlitzPreview'

const links = [
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#seu-caminho', label: 'Seu nível' },
  { href: '#precos', label: 'Plano gratuito' },
  { href: '#faq', label: 'Dúvidas' },
]

const faqs = [
  ['Preciso saber inglês para começar?', 'Você pode começar do zero, no A1, ou escolher seu nível.'],
  ['O que torna as revisões inteligentes?', 'Você indica o que lembrou. A Kivora usa seu histórico para trazer as palavras difíceis de volta mais cedo.'],
  ['Como funciona o AI Tutor?', 'Escolha uma situação e converse por texto ou voz. O tutor dá dicas durante a conversa. O modo de voz depende do navegador.'],
  ['Posso assinar o Pro agora?', 'Por enquanto, os novos cadastros são pelo plano gratuito.'],
  ['Funciona no celular?', 'Sim. Abra no navegador ou adicione a Kivora à tela inicial.'],
]

function Action({ id, children }: { id?: string; children: React.ReactNode }) {
  return <Link id={id} href="/register" transitionTypes={['kivora-auth']} className={styles.action}><span>{children}</span><span data-action-icon className={styles.actionIcon}><ArrowUpRight size={22} strokeWidth={1.8} aria-hidden="true" /></span></Link>
}

function Opening() {
  return (
    <>
      <section className={layout.opening} aria-labelledby="hero-title">
        <div className={layout.headline} data-hero-copy>
          <p className={layout.eyebrow}>
            <span>A1 – C2</span>
            <span>Prática diária</span>
          </p>
          <h1 id="hero-title"><span>Seu inglês.</span> Um mundo <em>mais aberto.</em></h1>
          <p className={layout.lead}>Ouça frases em inglês. Revise com flashcards. Pratique conversas com o tutor de IA.</p>
          <div className={layout.heroActions} data-hero-actions>
            <Action id="hero-signup">Começar grátis</Action>
            <a href="#como-funciona" className={layout.heroSecondary}>
              <span>Como funciona</span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
        <figure className={layout.panorama} data-hero-art>
          <Image src="/images/hero-reading-girl.svg" alt="" width={809} height={686} preload unoptimized />
        </figure>
      </section>
      <nav className={layout.index} aria-label="Percorrer a jornada">
        {[
          { label: 'Praticar', detail: 'Exercícios interativos', href: '#practice-choose', Icon: BookOpen },
          { label: 'Revisar', detail: 'Revisão espaçada', href: '#practice-recall', Icon: Layers2 },
          { label: 'Conversação', detail: 'Tutor de IA', href: '#conversacao', Icon: MessagesSquare },
        ].map(({ label, detail, href, Icon }) => (
          <a key={href} href={href} aria-label={label}>
            <Icon className={layout.indexIcon} aria-hidden="true" size={23} strokeWidth={1.45} />
            <span>{label}<small>{detail}</small></span>
            <ArrowRight className={layout.indexArrow} aria-hidden="true" size={17} />
          </a>
        ))}
      </nav>
    </>
  )
}

function PracticeDesk() {
  return (
    <section id="como-funciona" className={layout.desk} aria-labelledby="practice-title">
      <div className={layout.deskIntro}>
        <p className={layout.label}>Prática de inglês</p>
        <h2 id="practice-title">Menos decorar.<br /><em>Mais descobrir.</em></h2>
        <Image className={layout.bookArt} src="/images/open-book.svg" width={1024} height={1024} alt="" loading="lazy" unoptimized />
      </div>
      <div id="practice-demo" className={styles.demoWrap}><PracticePreview /></div>
    </section>
  )
}

function FieldNotes() {
  return (
    <div className={layout.fieldNotes}>
      <section id="revisoes" className={layout.field} aria-labelledby="memory-title">
        <div className={layout.caption}>
          <p className={layout.label}>Revisão espaçada</p>
          <h2 id="memory-title">Uma memória que <em>floresce.</em></h2>
          <div className={layout.reviewIntro}>
            <p>As palavras mais difíceis voltam primeiro.</p>
            <Image src="/images/review-flashcards.svg" width={748} height={738} alt="" loading="lazy" unoptimized />
          </div>
          <HeroFlashcard />
          <a href="#practice-recall" className={layout.underlink}>Revisar palavras <ArrowUpRight size={17} /></a>
        </div>
      </section>
      <section id="conversacao" className={layout.field} aria-labelledby="conversation-title">
        <div className={layout.caption}>
          <p className={layout.label}>Conversação com IA</p>
          <h2 id="conversation-title">Um café, <em>por favor.</em></h2>
          <p>Faça seu pedido por voz ou texto com o tutor.</p>
          <div data-field-reveal className={layout.coffeeExample}>
            <blockquote className={layout.quotation} lang="en">“I’d like a coffee, please.”</blockquote>
            <Image src="/images/notebook.svg" width={932} height={850} alt="" loading="lazy" unoptimized />
          </div>
          <Link href="/register" transitionTypes={['kivora-auth']} className={layout.underlink}>Criar conta para conversar <ArrowUpRight size={17} /></Link>
        </div>
      </section>
    </div>
  )
}

function CourseGuide() {
  return (
    <section id="seu-caminho" className={layout.guide} aria-labelledby="path-title">
      <div className={layout.guideIntro}>
        <p className={layout.label}>Do A1 ao C2</p>
        <h2 id="path-title">Escolha seu nível.</h2>
        <p>Explore as frases de cada etapa.</p>
      </div>
      <div className={styles.levelWrap}><LevelExplorer /></div>
    </section>
  )
}

function BlitzBoard() {
  return (
    <section id="blitz" className={layout.blitz} aria-labelledby="blitz-title">
      <div className={layout.blitzIntro}>
        <p className={layout.label}>Desafio semanal de inglês</p>
        <h2 id="blitz-title">Blitz</h2>
        <p>Pratique inglês em rodadas rápidas e some pontos no ranking semanal.</p>
        <Image src="/images/blitz-landing.webp" className={layout.blitzArt} alt="" width={800} height={736} unoptimized />
      </div>
      <div className={layout.blitzDemo}>
        <p className={layout.label}>Jogue uma prévia</p>
        <BlitzPreview />
        <p className={layout.blitzNote}>Prévia sem pontos no ranking.</p>
        <div className={layout.blitzLinks}>
          <Link href="/blitz" transitionTypes={['kivora-auth']} className={layout.underlink}>Abrir o Blitz <ArrowUpRight size={17} /></Link>
          <Link href="/register" transitionTypes={['kivora-auth']} className={layout.underlink}>Criar conta para jogar <ArrowUpRight size={17} /></Link>
        </div>
      </div>
    </section>
  )
}

function Membership() {
  return (
    <section id="precos" className={layout.membership} aria-labelledby="pricing-title">
      <div>
        <h2 id="pricing-title">Plano gratuito</h2>
        <p>Flashcards, tutor de IA, Blitz e acompanhamento do seu progresso.</p>
      </div>
      <Action>Começar grátis</Action>
    </section>
  )
}

export default function MindmarketLanding({ fontClasses }: { fontClasses: string }) {
  return (
    <JourneyMotion fontClasses={fontClasses}>
      <LandingNavigation links={links} />
      <main id="main-content" className={layout.spread}>
        <Opening />
        <PracticeDesk />
        <FieldNotes />
        <CourseGuide />
        <BlitzBoard />
        <Membership />
        <section id="faq" className={layout.questions} aria-labelledby="faq-title">
          <h2 id="faq-title">Dúvidas frequentes</h2>
          <LandingFAQ items={faqs} />
        </section>
      </main>
      <LandingFooter year={new Date().getUTCFullYear()} />
    </JourneyMotion>
  )
}
