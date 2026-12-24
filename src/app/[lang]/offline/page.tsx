import type { Metadata } from 'next'
import { Sprite } from '@/components/ui/sprite'
import { Retry } from '@/components/ui/retry'
import { tr, type Lang } from '@/lib/i18n'
export const metadata: Metadata = { title: 'Offline', robots: { index: false } }
export default async function Offline({ params }: { params: Promise<{ lang: Lang }> }) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-5">
      <div className="card max-w-md p-8 text-center sm:p-10">
        <Sprite id="sora" size={92} />
        <h1 className="mt-5 text-4xl">{t('You are offline.', 'Vous êtes hors ligne.')}</h1>
        <p className="mt-3 text-soft">{t('Your agents are still guarded: the decisions are taken on the server. The dashboard comes back with your connection.', 'Vos agents restent protégés : les décisions sont prises sur le serveur. Le tableau de bord revient avec votre connexion.')}</p>
        <Retry label={t('Try again', 'Réessayer')} />
      </div>
    </main>
  )
}
