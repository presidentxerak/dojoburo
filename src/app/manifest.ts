import type { MetadataRoute } from 'next'
import { icon } from '@/lib/build'

export default function manifest(): MetadataRoute.Manifest {
  const small = icon('/icons/icon-192.png')
  return {
    id: '/', name: 'Dojoburo', short_name: 'Dojoburo', description: 'Firewall for the agentic era. Test, contain and adapt your AI agents.',
    start_url: '/dashboard?source=pwa', scope: '/', display: 'standalone', display_override: ['standalone', 'minimal-ui'],
    background_color: '#f5f4fb', theme_color: '#f5f4fb', lang: 'en', categories: ['security', 'developer', 'productivity'],
    icons: [
      { src: small, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon('/icons/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icon('/icons/maskable-512.png'), sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Alerts', url: '/dashboard/alerts', icons: [{ src: small, sizes: '192x192' }] }, { name: 'Dojo', url: '/dashboard/dojo', icons: [{ src: small, sizes: '192x192' }] }],
  }
}
