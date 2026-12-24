import type { MetadataRoute } from 'next'
import { publicPacks } from '@/lib/catalog'
import { url } from '@/lib/seo'
export const revalidate = 3600
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const packs = await publicPacks()
  const pages: [string, number][] = [['/', 1], ['/threats', 0.9], ['/docs', 0.9], ['/demo', 0.8], ['/pricing', 0.7], ['/faq', 0.7], ['/about', 0.6], ['/security', 0.6], ['/privacy', 0.2], ['/terms', 0.2], ...packs.map((p) => [`/threats/${p.slug}`, 0.7] as [string, number])]
  return pages.flatMap(([path, priority]) => (['en', 'fr'] as const).map((lang) => ({ url: url(lang, path), priority, changeFrequency: 'weekly' as const, alternates: { languages: { en: url('en', path), fr: url('fr', path) } } })))
}
