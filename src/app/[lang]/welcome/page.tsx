import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { AuthCard } from '@/components/site/auth-card'
import { WelcomeForm } from '@/components/site/welcome-form'
import { hasSupabase } from '@/lib/env'
import { href, tr, type Lang } from '@/lib/i18n'
import { session } from '@/lib/workspace/load'
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Welcome', robots: { index: false } }
export default async function Welcome({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params
  const t = tr(lang)
  if (!hasSupabase) redirect(href(lang, '/login'))
  const s = await session()
  if (!s) redirect(href(lang, '/login'))
  if (s === 'mfa') redirect(`${href(lang, '/login')}?step=code`)
  if (s !== 'none') redirect(href(lang, '/dashboard'))
  return <AuthCard lang={lang} who="sora" title={t('Welcome.', 'Bienvenue.')} lead={t('A workspace gathers your agents, your team and your rules.', 'Un espace réunit vos agents, votre équipe et vos règles.')}><WelcomeForm lang={lang} /></AuthCard>
}
