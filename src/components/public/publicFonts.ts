import { DM_Sans, Newsreader } from 'next/font/google'

const sans = DM_Sans({ subsets: ['latin'], weight: 'variable', variable: '--landing-sans' })
const serif = Newsreader({ subsets: ['latin'], weight: 'variable', style: ['normal', 'italic'], variable: '--landing-serif' })

export const publicFonts = `${sans.variable} ${serif.variable}`
