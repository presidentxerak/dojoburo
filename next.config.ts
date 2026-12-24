import type { NextConfig } from 'next'

const headers = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
]

const config: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  experimental: { optimizePackageImports: ['lucide-react', 'recharts', 'framer-motion'], serverActions: { bodySizeLimit: '256kb' } },
  images: { unoptimized: true },
  async headers() {
    return [
      { source: '/:path*', headers },
      { source: '/art/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      { source: '/sdk/:path*', headers: [{ key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' }, { key: 'Cache-Control', value: 'public, max-age=3600' }] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ]
  },
  // Addresses of the previous product still printed or bookmarked somewhere.
  async redirects() {
    return ['/dojo/:path*', '/ecole/:path*', '/formation/:path*', '/tarifs', '/nouveautes', '/communaute', '/profil', '/library/:path*', '/metier/:path*', '/7-jours', '/academy/:path*']
      .map((source) => ({ source, destination: source === '/tarifs' ? '/fr/pricing' : '/', permanent: false }))
  },
}
export default config
