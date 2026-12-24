import type { Metadata } from 'next'
import { connection } from 'next/server'
import { AuthCard } from '@/components/site/auth-card'
import { LoginForm } from '@/components/site/login-form'
import { hasSupabase } from '@/lib/env'
import { tr, type Lang } from '@/lib/i18n'
import { meta } from '@/lib/seo'
type P = { params: Promise<{ lang: Lang }>; searchParams: Promise<Record<string, string | undefined>> }
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params; return meta(lang, '/login', tr(lang)('Sign in', 'Connexion'), tr(lang)('Open your dojo.', 'Ouvrez votre dojo.'), false) }
export default async function Login({ params, searchParams }: P) {
  await connection()
  const { lang } = await params
  const q = await searchParams
  const t = tr(lang)
  return <AuthCard lang={lang} who="rin" title={t('Who goes there?', 'Qui va là ?')} lead={t('A link by email is enough. No password to remember.', 'Un lien par e-mail suffit. Aucun mot de passe à retenir.')}><LoginForm lang={lang} next={q.next} step={q.step} error={q.error} open={hasSupabase} /></AuthCard>
}
