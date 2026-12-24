import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { LiveApp } from '@/components/app/live-app'
import { hasSupabase } from '@/lib/env'
import { href, tr, type Lang } from '@/lib/i18n'
import { loadSnapshot, session } from '@/lib/workspace/load'

type P = { params: Promise<{ lang: string }> }
export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: P): Promise<Metadata> { return { title: tr((await params).lang as Lang)('Dashboard', 'Tableau de bord'), robots: { index: false, follow: false } } }

export default async function Layout({ children, params }: P & { children: ReactNode }) {
  const lang = (await params).lang as Lang
  if (!hasSupabase) redirect(href(lang, '/login'))
  const s = await session()
  if (!s) redirect(href(lang, '/login'))
  if (s === 'mfa') redirect(`${href(lang, '/login')}?step=code`)
  if (s === 'none') redirect(href(lang, '/welcome'))
  return <LiveApp initial={await loadSnapshot(s)} lang={lang} key={s.workspace.id}>{children}</LiveApp>
}
