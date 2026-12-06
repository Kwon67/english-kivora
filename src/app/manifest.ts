import type { MetadataRoute } from 'next'
import { BRAND_PAPER } from '@/lib/brandColors'
import { brandAsset } from '@/lib/brandAssets'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Kivora English',
    short_name: 'Kivora',
    description: 'Plataforma de aprendizado de inglês',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    background_color: BRAND_PAPER,
    theme_color: BRAND_PAPER,
    icons: [
      {
        src: brandAsset('/icon-192.png'),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: brandAsset('/icon-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: brandAsset('/icon-192.png'),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: brandAsset('/icon-512.png'),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  }
}
