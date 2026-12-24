'use client'
import { ArrowUpRight, Check, CreditCard } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { choosePlan, openPortal, refreshPlan } from '@/app/actions/billing'
import type { BillingRow } from '@/app/actions/workspace'
import { Sprite } from '@/components/ui/sprite'
import { isPaid, PLANS, type Every } from '@/content/plans'
import { locale } from '@/lib/i18n'
import { takeWish } from '@/lib/wish'
import { useWorkspace } from '../context'
import { Segmented } from '../ui'

export function PlanPanel({ billing, open, onChange }: { billing: BillingRow | null; open: boolean; onChange: () => void }) {
  const w = useWorkspace()
  const { t, b, lang, snap, run, reload } = w
  const q = useSearchParams()
  const [every, setEvery] = useState<Every>(q.get('every') === 'month' ? 'month' : 'year')
  const [busy, setBusy] = useState<string | null>(null)
  const box = useRef<HTMLElement>(null)
  const back = useRef(false)
  const plan = PLANS.find((p) => p.id === snap.workspace.plan) ?? PLANS[0]
  const n = (v: number) => v.toLocaleString(locale(lang))
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale(lang), { day: 'numeric', month: 'long', year: 'numeric' })
  const paying = !!billing && ['active', 'trialing', 'past_due'].includes(billing.status)
  const wanted = q.get('plan'), done = q.get('billing') === 'done'

  useEffect(() => { takeWish(); if (isPaid(wanted)) box.current?.scrollIntoView({ block: 'start' }) }, [wanted])
  useEffect(() => {
    if (!done || back.current || !w.isOwner) return
    back.current = true
    history.replaceState(null, '', location.pathname)
    void run(refreshPlan()).then((r) => { if (r !== null) { reload(); onChange() } })
  }, [done, w.isOwner, run, reload, onChange])

  const leave = async (id: string, p: ReturnType<typeof openPortal>) => { setBusy(id); const r = await run(p); if (r) location.assign(r.url); else setBusy(null) }
  return (
    <section ref={box} className="card scroll-mt-24 p-6 sm:p-8" aria-labelledby="plan">
      <div className="flex flex-wrap items-center gap-4">
        <Sprite id={plan.crew} size={64} />
        <div className="min-w-0 flex-1"><h2 id="plan" className="text-2xl font-bold tracking-tight">{t('Plan:', 'Formule :')} {b(plan.name)}</h2>
          <p className="text-soft"><span className="num">{snap.agents.length}/{n(plan.agents)}</span> agents · <span className="num">{n(plan.checks)}</span> {t('checks per month', 'vérifications par mois')} · <span className="num">{plan.retention}</span> {t('days of traces', 'jours de traces')}</p>
          {paying && billing.status === 'past_due' ? <p className="mt-1 font-semibold text-risk">{t('The last payment failed. Update your card to keep this plan.', 'Le dernier paiement a échoué. Mettez votre carte à jour pour garder cette formule.')}</p>
            : paying && billing.ends_at ? <p className="mt-1 font-semibold text-warn">{t('Ends on', 'Se termine le')} {day(billing.ends_at)}</p>
              : paying && billing.renews_at ? <p className="mt-1 text-soft">{t('Renews on', 'Renouvellement le')} {day(billing.renews_at)}</p> : null}</div>
        {billing && billing.status !== 'none' && w.isOwner && open && <button type="button" disabled={!!busy} onClick={() => leave('portal', openPortal(lang))} className="btn btn-quiet"><CreditCard size={18} />{t('Card, invoices, change', 'Carte, factures, changement')}</button>}
      </div>
      {!paying && open && w.isOwner && plan.id === 'community' && (
        <div className="mt-6">
          <Segmented<Every> label={t('Billing', 'Facturation')} value={every} onChange={setEvery} options={[{ value: 'month', label: t('Monthly', 'Mensuel') }, { value: 'year', label: t('Yearly, 2 months free', 'Annuel, 2 mois offerts') }]} />
          <ul className="mt-4 grid gap-3 lg:grid-cols-3">{PLANS.filter((p) => isPaid(p.id)).map((p) => (
            <li key={p.id} className={`flex flex-col rounded-3xl p-5 ${wanted === p.id ? 'bg-brand-soft ring-2 ring-brand' : 'bg-canvas'}`}>
              <h3 className="text-lg font-bold">{b(p.name)}</h3>
              <p className="mt-1"><span className="num text-3xl">{n(p[every])} €</span> <span className="text-sm text-soft">{t('excl. tax', 'HT')} / {every === 'year' ? t('year', 'an') : t('month', 'mois')}</span></p>
              <ul className="mb-5 mt-3 space-y-1 text-sm text-soft">{[`${n(p.agents)} agents`, `${n(p.checks)} ${t('checks per month', 'vérifications par mois')}`, `${n(p.members)} ${t('members', 'membres')}`].map((x) => <li key={x} className="flex gap-2"><Check size={17} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
              <button type="button" disabled={!!busy} onClick={() => leave(p.id, choosePlan(p.id, every, lang))} className="btn btn-primary mt-auto w-full" aria-label={`${t('Choose', 'Choisir')} ${b(p.name)}`}>{busy === p.id ? t('Opening...', 'Ouverture...') : t('Choose', 'Choisir')}<ArrowUpRight size={18} /></button>
            </li>))}</ul>
          <p className="mt-3 text-sm text-faint">{t('Paid at Stripe. Stop whenever you want.', 'Paiement chez Stripe. Vous arrêtez quand vous voulez.')}</p>
        </div>
      )}
    </section>
  )
}
