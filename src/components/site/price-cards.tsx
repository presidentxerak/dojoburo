'use client'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Segmented } from '@/components/app/ui'
import { Rise } from '@/components/ui/motion'
import { Sprite } from '@/components/ui/sprite'
import { PLANS, type Every } from '@/content/plans'
import { href, locale, pick, tr, type Lang } from '@/lib/i18n'
import { PLAN_WISH } from '@/lib/wish'

export function PriceCards({ lang, open, contact }: { lang: Lang; open: boolean; contact: string }) {
  const t = tr(lang)
  const [every, setEvery] = useState<Every>('month')
  const n = (v: number) => v.toLocaleString(locale(lang))
  return (
    <div className="mx-auto max-w-7xl px-5">
      <div className="mx-auto mb-8 max-w-[calc(72rem-2.5rem)]"><Segmented<Every> label={t('Billing', 'Facturation')} value={every} onChange={setEvery} options={[{ value: 'month', label: t('Monthly', 'Mensuel') }, { value: 'year', label: t('Yearly, 2 months free', 'Annuel, 2 mois offerts') }]} /></div>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((p, i) => (
          <li key={p.id}><Rise delay={i * 0.05} className="h-full">
            <section aria-labelledby={`plan-${p.id}`} className={`card card-live flex h-full flex-col p-6 ${p.id === 'business' ? 'ring-4 ring-brand/20' : ''}`}>
              <Sprite id={p.crew} size={64} className="hop" />
              <h2 id={`plan-${p.id}`} className="mt-4 text-2xl leading-tight">{pick(lang, p.name)}</h2>
              <p className="mt-2 text-soft sm:min-h-[3.25rem]">{pick(lang, p.who)}</p>
              <p className="mt-5" aria-live="polite"><span className="num text-5xl">{n(p[every])} €</span></p>
              <p className="mt-1 text-sm text-faint">{p.id === 'community' ? t('No card, no end date', 'Sans carte, sans date de fin') : every === 'year' ? t('excl. tax, per year', 'HT, par an') : t('excl. tax, per month', 'HT, par mois')}</p>
              <dl className="mb-7 mt-5 space-y-2 rounded-3xl bg-canvas p-4 text-sm">{([['Agents', n(p.agents)], [t('Checks per month', 'Vérifications par mois'), n(p.checks)], [t('Members', 'Membres'), n(p.members)], [t('Traces kept', 'Traces conservées'), t(`${p.retention} days`, `${p.retention} jours`)]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-soft">{k}</dt><dd className="num whitespace-nowrap">{v}</dd></div>)}</dl>
              {p.id === 'community' ? <Link href={href(lang, '/login')} className="btn btn-quiet mt-auto w-full">{t('Start free', 'Commencer')}</Link>
                : open ? <Link href={href(lang, `/dashboard/settings?plan=${p.id}&every=${every}`)} prefetch={false} onClick={() => { try { localStorage.setItem(PLAN_WISH, `${p.id}.${every}`) } catch { /* private window */ } }} className={`btn mt-auto w-full ${p.id === 'business' ? 'btn-primary' : 'btn-quiet'}`} aria-label={`${t('Choose', 'Choisir')} ${pick(lang, p.name)}`}>{t('Choose', 'Choisir')}<ArrowRight size={18} className="nudge" /></Link>
                  : contact ? <a href={`mailto:${contact}?subject=Dojoburo%20${p.id}`} className="btn btn-quiet mt-auto w-full">{t('Write to us', 'Nous écrire')}</a> : <span className="btn btn-quiet pointer-events-none mt-auto w-full">{t('Opening soon', 'Bientôt ouvert')}</span>}
            </section>
          </Rise></li>
        ))}
      </ul>
      <ul className="card mt-6 grid gap-x-8 gap-y-3 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4" aria-label={t('In every plan', 'Dans chaque formule')}>{[t('Every threat pack, and your own', 'Tous les packs de menaces, et les vôtres'), t('Red team in the dojo', 'Red team dans le dojo'), t('Runtime guard and immune memory', 'Runtime Guard et mémoire immunitaire'), t('Cost ceilings and kill switch', 'Plafonds de coûts et coupe-circuit')].map((x) => <li key={x} className="flex gap-2.5 font-semibold"><Check size={20} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
      {contact && <p className="mt-5 text-soft">{t('More than that?', 'Au-delà ?')} <a href={`mailto:${contact}?subject=Dojoburo`} className="link">{t('Write to us', 'Écrivez-nous')}</a></p>}
    </div>
  )
}
