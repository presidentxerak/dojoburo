import type { Metadata } from 'next'
import { SITE_URL } from './env'
import { href, type Lang } from './i18n'

export const NAME = 'Dojoburo'
export const TAGLINE = { en: 'Firewall for the agentic era.', fr: 'Le pare-feu de l\'ère des agents.' }
export const SUBTITLE = {
  en: 'Open, modular security packs that test, contain, and adapt your AI agents—built by developers, updated continuously as threats evolve.',
  fr: 'Des packs de sécurité ouverts et modulaires qui testent, contiennent et adaptent vos agents IA. Conçus par des développeurs, mis à jour en continu au rythme des menaces.',
}
export const url = (lang: Lang, path: string) => `${SITE_URL}${href(lang, path)}`

export function meta(lang: Lang, path: string, title: string, description: string, index = true): Metadata {
  const canonical = url(lang, path)
  const images = [{ url: `${SITE_URL}/og/${lang}`, width: 1200, height: 630, alt: `${NAME}. ${TAGLINE[lang]}`, type: 'image/png' }]
  return {
    title, description,
    alternates: { canonical, languages: { en: url('en', path), fr: url('fr', path), 'x-default': url('en', path) } },
    openGraph: { type: 'website', siteName: NAME, title, description, url: canonical, locale: lang === 'fr' ? 'fr_FR' : 'en_US', alternateLocale: lang === 'fr' ? 'en_US' : 'fr_FR', images },
    twitter: { card: 'summary_large_image', title, description, images },
    robots: index ? { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } : { index: false, follow: false },
  }
}

export const organization = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: NAME, url: SITE_URL, logo: `${SITE_URL}/icons/icon-512.png` }
export const breadcrumbs = (lang: Lang, trail: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [[lang === 'fr' ? 'Accueil' : 'Home', '/'] as [string, string], ...trail].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(lang, path) })),
})
