import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { DemoApp } from '@/components/app/demo-app'
import { isLang, tr } from '@/lib/i18n'
import { meta } from '@/lib/seo'

type P = { params: Promise<{ lang: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params
  const l = isLang(lang) ? lang : 'en'
  return meta(l, '/demo', tr(l)('Live demo: a dojo for AI agents', 'Démo en direct : un dojo pour agents IA'), tr(l)('Watch three fictional agents at work, attack them in the dojo and activate the protection. Everything runs in your browser.', 'Regardez trois agents fictifs travailler, attaquez-les dans le dojo et activez la protection. Tout s\'exécute dans votre navigateur.'))
}
export default async function Layout({ children, params }: P & { children: ReactNode }) {
  const { lang } = await params
  if (!isLang(lang)) notFound()
  return <DemoApp lang={lang}>{children}</DemoApp>
}
