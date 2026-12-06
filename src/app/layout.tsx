import './globals.css'
import { publicFonts } from '@/components/public/publicFonts'
import theme from '@/components/public/PublicPalette.module.css'
import BrandMark from '@/components/ui/BrandMark'
import { publicSiteOrigin } from '@/lib/publicSite'
import type { Metadata, Viewport } from 'next';
import { DM_Mono, Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import AnalyticsProvider from '@/components/layout/AnalyticsProvider';
import SiteAnalytics from '@/components/layout/SiteAnalytics';
import SitePointer from '@/components/layout/SitePointer';
import PWAExperience from '@/features/pwa/components/PWAExperience';
import { BRAND_PAPER } from '@/lib/brandColors';
import { brandAsset } from '@/lib/brandAssets'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  adjustFontFallback: true,
  variable: '--font-kivora',
});

const dmMono = DM_Mono({
  weight: ['400', '500'],
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  adjustFontFallback: true,
  variable: '--font-kivora-mono',
});

export const metadata: Metadata = {
  applicationName: 'Kivora English',
  title: {
    default: 'Kivora English | Aprenda inglês com prática diária',
    template: '%s | Kivora English',
  },
  description:
    'Plataforma de aprendizado de inglês com trilhas por nível, exercícios interativos e acompanhamento de progresso.',
  keywords: ['aprender inglês', 'EdTech', 'inglês online', 'trilhas de inglês', 'prática de inglês'],
  authors: [{ name: 'Kivora English' }],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: 'https://english-kivora.vercel.app',
    title: 'Kivora English | Aprenda inglês com prática diária',
    description: 'Plataforma de aprendizado de inglês.',
    siteName: 'Kivora English',
    images: [publicSiteOrigin + brandAsset('/images/kivora-social-2026.png')],
  },
  twitter: {
    card: 'summary_large_image',
    images: [publicSiteOrigin + brandAsset('/images/kivora-social-2026.png')],
    title: 'Kivora English',
    description: 'Aprenda inglês com prática diária.',
  },
  manifest: '/manifest.webmanifest',
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: brandAsset('/favicon.svg'), type: 'image/svg+xml' },
      { url: brandAsset('/icon-192.png'), sizes: '192x192', type: 'image/png' },
      { url: brandAsset('/icon-512.png'), sizes: '512x512', type: 'image/png' }
    ],
    apple: [{ url: brandAsset('/apple-touch-icon.png'), sizes: '180x180', type: 'image/png' }]
  },
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
    url: false
  },
  appleWebApp: {
    capable: true,
    title: 'Kivora English',
    statusBarStyle: 'black-translucent'
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: BRAND_PAPER
};

export default async function RootLayout({
  children


}: {children: React.ReactNode;}) {
  const publicVapidKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || process.env.VAPID_PUBLIC_KEY?.trim() || null;

  return (
	    <html lang="pt-BR" suppressHydrationWarning data-scroll-behavior="smooth" className={`${inter.variable} ${dmMono.variable} ${publicFonts} ${theme.palette}`}>
	      <body suppressHydrationWarning className="premium-theme antialiased min-h-screen min-h-[100svh]">
	        <script async src="/pwa-init.js" />
	        <div
	          id="pwa-boot-splash"
	          aria-hidden="true"
	          style={{ display: 'none' }}
	          className="pointer-events-none fixed inset-0 z-[9999] flex-col items-center justify-center bg-surface text-primary"
	        >
	          <div className="flex flex-col items-center gap-3">
	            <BrandMark showSubtitle={false} />
	          </div>
	        </div>
	        <a
	          href="#main-content"
	          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary focus:shadow-md"
	        >
	          Ir para o conteúdo principal
	        </a>
	          {children}
	          <SitePointer />
	          <AnalyticsProvider />
	          <SiteAnalytics />
	          <PWAExperience publicVapidKey={publicVapidKey} />
	          <Toaster
	            position="bottom-center"
	            richColors={false}
	            closeButton
	            offset="1rem"
	            mobileOffset={{
	              bottom: 'var(--app-toast-offset-bottom, 5.5rem)',
	              left: '0.75rem',
	              right: '0.75rem',
	            }}
	            toastOptions={{
	              classNames: {
	                toast: 'kivora-toast',
	              },
	            }}
	          />
	      </body>
	    </html>);

}
