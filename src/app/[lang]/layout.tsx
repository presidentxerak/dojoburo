import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { Motion } from '@/components/ui/motion'
import { ServiceWorker } from '@/components/ui/service-worker'
import { icon } from '@/lib/build'
import { SITE_URL } from '@/lib/env'
import { isLang, LangParams, tr } from '@/lib/i18n'
import { NAME, SUBTITLE, TAGLINE } from '@/lib/seo'
import '../globals.css'

const outfit = localFont({ src: '../../fonts/outfit-latin-wght-normal.woff2', weight: '100 900', variable: '--font-outfit', display: 'swap' })

export const generateStaticParams = LangParams
export const dynamicParams = false

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f5f4fb', colorScheme: 'light' }

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params
  const l = isLang(lang) ? lang : 'en'
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${NAME} · ${TAGLINE[l]}`, template: `%s · ${NAME}` },
    description: SUBTITLE[l],
    applicationName: NAME,
    manifest: '/manifest.webmanifest',
    icons: { icon: [{ url: icon('/favicon.svg'), type: 'image/svg+xml' }, { url: icon('/favicon-96.png'), sizes: '96x96', type: 'image/png' }], apple: icon('/apple-touch-icon.png') },
    appleWebApp: { capable: true, title: NAME, statusBarStyle: 'default' },
    formatDetection: { telephone: false },
  }
}

export default async function RootLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLang(lang)) notFound()
  return (
    <html lang={lang} className={outfit.variable}>
      <body>
        <a href="#main" className="btn btn-primary btn-sm fixed left-3 top-3 z-[100] -translate-y-24 focus:translate-y-0">{tr(lang)('Skip to content', 'Aller au contenu')}</a>
        <Motion>{children}</Motion>
        <ServiceWorker lang={lang} />
      </body>
    </html>
  )
}
