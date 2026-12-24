import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { Footer } from '@/components/site/footer'
import { Header } from '@/components/site/header'
import { isLang } from '@/lib/i18n'

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isLang(lang)) notFound()
  return <><Header lang={lang} /><main id="main" className="overflow-x-clip">{children}</main><Footer lang={lang} /></>
}
