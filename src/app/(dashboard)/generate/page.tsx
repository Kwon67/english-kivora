import Display from '@/components/ui/Display'
import GenerateClient from '@/features/ai/components/GenerateClient'

export const maxDuration = 60

export const metadata = {
  title: 'Gerador IA',
  description: 'Gere packs de vocabulário com IA, revise a prévia e salve com áudio neural.',
}

export default function GeneratePage() {
  return (
    <div className="gm gm-generator" data-granola="generate">
      <header>
        <p className="gm-eyebrow">Gerador IA</p>
        <Display>Um pack novo, <em>sobre o seu tema.</em></Display>
        <p className="gm-sub">Diga o assunto e o nível. A IA escreve as frases com tradução, você confere a prévia e só depois salva, já com áudio.</p>
      </header>
      <GenerateClient />
    </div>
  )
}
