import type { Metadata } from 'next'
import { AuthCard } from '@/components/site/auth-card'
import { InviteForm } from '@/components/site/welcome-form'
import { hasSupabase } from '@/lib/env'
import { tr, type Lang } from '@/lib/i18n'
import { session } from '@/lib/workspace/load'
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Invitation', robots: { index: false } }
export default async function Invite({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params
  const t = tr(lang)
  const s = hasSupabase ? await session() : null
  return <AuthCard lang={lang} who="hana" title={t('You are invited.', 'Vous êtes invité.')} lead={t('Someone wants you to guard their agents with them.', 'Quelqu\'un souhaite garder ses agents avec vous.')}><InviteForm lang={lang} signedIn={!!s && s !== 'mfa'} /></AuthCard>
}
