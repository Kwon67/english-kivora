import './words-scenes.css'
import { Check } from 'lucide-react'

/**
 * The card being written, live: the English on top, the meaning below. When the word is saved the finished card drops
 * into the pile behind it and a blank one takes its place.
 */
export default function WordPreview({ en, pt, collection, saved }: { en: string; pt: string; collection: string; saved: string }) {
  const done = Boolean(saved) && !en && !pt
  return (
    <section className="k-scene k-word-preview" data-tone="lime" data-own-motion aria-hidden="true">
      <div className="k-word-pile">
        <span /><span />
        {done ? <div key={saved} className="k-word-card k-word-filed"><span className="k-word-top"><Check size={18} strokeWidth={2.2} />Guardada</span><p className="k-card-title" lang="en">{saved}</p></div> : null}
        <div key={`blank-${saved}`} className="k-word-card" data-empty={(!en && !pt) || undefined}>
          <span className="k-word-top">{collection}</span>
          <p className="k-card-title" lang="en" data-empty={!en.trim() || undefined}>{en.trim() || 'take a break'}</p>
          <p className="k-card-copy" data-empty={!pt.trim() || undefined}>{pt.trim() || 'fazer uma pausa'}</p>
        </div>
      </div>
      <p className="k-scene-note">É assim que ela vai aparecer na sua revisão.</p>
    </section>
  )
}
