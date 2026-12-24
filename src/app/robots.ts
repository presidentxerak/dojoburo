import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/env'
import { TRAP } from '@/lib/shield'
export default function robots(): MetadataRoute.Robots {
  const closed = ['/dashboard', '/fr/dashboard', '/api/', '/auth/', '/login', '/fr/login', '/welcome', '/fr/welcome', '/invite', '/fr/invite', '/offline', '/fr/offline', TRAP, `/fr${TRAP}`]
  return { rules: [{ userAgent: '*', allow: '/', disallow: closed }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL }
}
