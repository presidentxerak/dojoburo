'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowRight, Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { m } from 'framer-motion'
import { useState } from 'react'
import { Art, Sprite } from '@/components/ui/sprite'
import { InstallButton } from '@/components/ui/install-button'
import { POSTURE } from '@/content/labels'
import { postureFrom } from '@/engine/posture'
import { FOE_OF } from '@/game/places'
import { locale } from '@/lib/i18n'
import type { Range, Trace } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { compact, int, usd, useNow } from '../format'
import { Title } from '../shell'
import { refused, Step } from '../trace'
import { AccountGuide } from '../tutorial'
import { Count, Ring, Segmented } from '../ui'

const Chart = dynamic(() => import('../chart'), { ssr: false, loading: () => <div className="skeleton h-full" /> })

export function Overview() {
  const w = useWorkspace()
  const { snap, t, b, lang } = w
  const now = useNow()
  const [metric, setMetric] = useState<'traffic' | 'cost'>('traffic')
  const [hide, setHide] = useState<string[]>([])
  const [bucket, setBucket] = useState<string | null>(null)
  const [foe, setFoe] = useState<string | null>(null)
  // One moment of the chart, chosen by the visitor. It filters the steps below.
  const spot = snap.series.findIndex((p) => p.bucket === bucket), point = snap.series[spot]
  const span = snap.series.length > 1 ? new Date(snap.series[1].bucket).getTime() - new Date(snap.series[0].bucket).getTime() : 0
  const inside = (x: Trace) => { if (!point) return true; const d = new Date(x.created_at).getTime() - new Date(point.bucket).getTime(); return d >= 0 && d < span }
  const attackers = [...snap.traces.reduce((map, x) => { if (x.pack_slug && inside(x)) { const e = map.get(x.pack_slug) ?? { stopped: 0, seen: 0 }; if (refused(x)) e.stopped++; else e.seen++; map.set(x.pack_slug, e) } return map }, new Map<string, { stopped: number; seen: number }>())].filter(([k]) => snap.packs.some((p) => p.slug === k)).sort((a, c) => c[1].stopped + c[1].seen - a[1].stopped - a[1].seen).slice(0, 6)
  const most = Math.max(1, ...attackers.map(([, e]) => e.stopped + e.seen))
  const picks = snap.traces.filter((x) => inside(x) && (!foe || x.pack_slug === foe))
  const total = snap.series.reduce((a, p) => ({ requests: a.requests + p.requests, stopped: a.stopped + p.stopped, cost: a.cost + p.cost_usd }), { requests: 0, stopped: 0, cost: 0 })
  const scored = snap.agents.filter((a) => a.score !== null)
  const score = scored.length ? Math.round(scored.reduce((n, a) => n + a.score!, 0) / scored.length) : null
  const posture = postureFrom(snap.stopped_recently)
  const waiting = snap.rules.filter((r) => r.mode !== 'enforce' && snap.packs.some((p) => p.slug === r.pack_slug)).length
  const open = snap.alerts.filter((a) => a.status === 'open')
  const period = { 1: t('last hour', 'dernière heure'), 24: t('last 24 hours', '24 dernières heures'), 168: t('last 7 days', '7 derniers jours') }[snap.range]
  const steps: [boolean, string, string][] = [
    [snap.agents.length > 0, t('Create your first agent', 'Créez votre premier agent'), 'agents'], [snap.traces.length > 0, t('Connect it with a key', 'Connectez-le avec une clé'), snap.agents[0] ? `agents/${snap.agents[0].slug}` : 'settings'],
    [snap.drills.length > 0 || snap.rules.some((r) => r.tested_at), t('Test it in the dojo', 'Testez-le dans le dojo'), 'dojo'], [snap.rules.some((r) => r.mode === 'enforce'), t('Activate the protection', 'Activez la protection'), 'guard'],
  ]
  const next = steps.find(([ok]) => !ok)
  const say = open.some((a) => a.severity === 'critical') ? t('A critical alert is waiting for you. Start there.', 'Une alerte critique vous attend. Commencez par là.')
    : posture !== 'normal' ? b(POSTURE[posture].hint) : waiting ? t(`${waiting} packs only observe. Test them, then activate them.`, `${waiting} packs ne font qu'observer. Testez-les, puis activez-les.`) : t('Everything is in place. Test again after each change of an agent.', 'Tout est en place. Refaites un test après chaque changement d\'un agent.')
  return (
    <>
      <Title lead={snap.agents.length ? t('What your agents asked for, and what the guard answered.', 'Ce que vos agents ont demandé, et ce que le garde a répondu.') : undefined}>{snap.agents.length ? t('Today at the dojo', 'Aujourd\'hui au dojo') : t('Welcome to the dojo', 'Bienvenue au dojo')}</Title>

      {w.mode === 'live' && <AccountGuide />}
      {next && w.mode === 'live' && (
        <section className="card mb-6 flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8" aria-label={t('First steps', 'Premiers pas')}>
          <Sprite id="haru" size={88} />
          <ol className="grid flex-1 gap-2 sm:grid-cols-2">{steps.map(([ok, label, to], i) => <li key={to}><Link href={w.to(to)} className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors ${label === next[1] ? 'bg-brand text-white' : 'bg-canvas hover:bg-brand-soft'}`}><span className={`num grid size-7 place-items-center rounded-full text-sm ${ok ? 'bg-ok text-white' : label === next[1] ? 'bg-white text-brand-deep' : 'bg-white'}`}>{ok ? <Check size={16} /> : i + 1}</span>{label}</Link></li>)}</ol>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.9fr_1fr]">
        <section className="card p-5 sm:p-7" aria-labelledby="traffic">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h2 id="traffic" className="text-base font-semibold tracking-normal text-soft">{metric === 'traffic' ? t('Requests', 'Requêtes') : t('Cost', 'Coût')}, {period}</h2>
              <p className="num mt-1 text-5xl leading-none sm:text-6xl">{metric === 'traffic' ? <Count value={total.requests} format={int(lang)} /> : <Count value={total.cost} format={usd(lang)} />}</p>
              <p className="mt-2 font-semibold text-risk"><span className="num"><Count value={total.stopped} format={int(lang)} /></span> {t('stopped', 'arrêtées')}</p></div>
            <div className="flex flex-wrap gap-2"><Segmented label={t('Figure', 'Mesure')} value={metric} onChange={setMetric} options={[{ value: 'traffic', label: t('Traffic', 'Trafic') }, { value: 'cost', label: t('Cost', 'Coût') }]} /><Segmented<Range> label={t('Period', 'Période')} value={snap.range} onChange={(r) => w.run(w.actions.setRange(r))} options={[{ value: 1, label: '1 h' }, { value: 24, label: '24 h' }, { value: 168, label: t('7 d', '7 j') }]} /></div>
          </div>
          <div className="mt-5 h-60 sm:h-72"><Chart data={snap.series} range={snap.range} lang={lang} metric={metric} hide={hide} picked={point?.bucket ?? null} onPick={(x) => setBucket(x === bucket ? null : x)} /></div>
          <div className="mt-4 flex min-h-11 flex-wrap items-center gap-2" aria-live="polite">
            {metric === 'traffic' && ([['requests', t('Requests', 'Requêtes'), '#7c3aed'], ['stopped', t('Stopped', 'Arrêtées'), '#e11d48']] as const).map(([k, label, c]) => <button key={k} type="button" aria-pressed={!hide.includes(k)} onClick={() => setHide(hide.includes(k) ? [] : [k])} className={`flex min-h-9 items-center gap-2 rounded-full bg-canvas px-3.5 text-sm font-semibold transition-opacity ${hide.includes(k) ? 'opacity-45' : ''}`}><i className="size-2.5 rounded-full" style={{ background: c }} />{label}</button>)}
            {point ? <div className="flex w-full items-center gap-1 rounded-full bg-brand-soft p-1 text-sm text-brand-deep sm:ml-auto sm:w-auto"><button type="button" disabled={spot < 1} aria-label={t('Moment before', 'Moment précédent')} onClick={() => setBucket(snap.series[spot - 1].bucket)} className="grid size-9 place-items-center rounded-full hover:bg-white disabled:opacity-30"><ChevronLeft size={18} /></button><p className="min-w-0 flex-1 truncate text-center font-semibold">{new Date(point.bucket).toLocaleString(locale(lang), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · <span className="num">{int(lang)(point.requests)}</span> · <span className="num text-risk">{int(lang)(point.stopped)}</span> · <span className="num">{usd(lang)(point.cost_usd)}</span></p><button type="button" disabled={spot >= snap.series.length - 1} aria-label={t('Moment after', 'Moment suivant')} onClick={() => setBucket(snap.series[spot + 1].bucket)} className="grid size-9 place-items-center rounded-full hover:bg-white disabled:opacity-30"><ChevronRight size={18} /></button><button type="button" aria-label={t('Back to the whole period', 'Revenir à toute la période')} onClick={() => setBucket(null)} className="grid size-9 place-items-center rounded-full hover:bg-white"><X size={17} /></button></div>
              : <p className="text-sm text-faint sm:ml-auto">{t('Slide over the chart, touch to open a moment.', 'Glissez sur le graphe, touchez pour ouvrir un moment.')}</p>}
          </div>
        </section>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <section className="card flex items-center gap-5 p-6" aria-labelledby="robust"><Ring lang={lang} score={score} size={136} label={t('Robustness', 'Robustesse')} /><div><h2 id="robust" className="text-xl font-bold tracking-tight">{t('Robustness', 'Robustesse')}</h2><p className="mt-1 text-soft">{score === null ? t('Run a complete test in the dojo to get a score.', 'Lancez un test complet dans le dojo pour obtenir un score.') : t('Average of your agents, with the protection active today.', 'Moyenne de vos agents, avec la protection active aujourd\'hui.')}</p><Link href={w.to('dojo')} className="link mt-2 inline-block">{t('Open the dojo', 'Ouvrir le dojo')}</Link></div></section>
          <section className="card flex items-center gap-4 p-6" aria-label={t('Advice from Sora', 'Conseil de Sora')}><Sprite id="sora" size={76} /><p className="font-semibold">{say}</p></section>
        </div>
      </div>

      {snap.traces.length > 0 && (
        <section className="card mt-5 p-5 sm:p-7" aria-labelledby="attackers">
          <h2 id="attackers" className="text-2xl font-bold tracking-tight">{t('Who is attacking?', 'Qui attaque ?')}</h2>
          <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-soft"><span>{t('Among the latest steps. Touch a monster to follow it.', 'Parmi les dernières étapes. Touchez un monstre pour le suivre.')}</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-[#e11d48]" />{t('stopped', 'arrêtée')}</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-[#d98a06]" />{t('observed', 'observée')}</span></p>
          {attackers.length ? <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{attackers.map(([slug, e]) => { const p = snap.packs.find((y) => y.slug === slug)!; return (
            <li key={slug}><button type="button" aria-pressed={foe === slug} onClick={() => setFoe(foe === slug ? null : slug)} className={`flex w-full items-center gap-3 rounded-3xl p-3 text-left transition-all active:scale-[.98] ${foe === slug ? 'bg-brand-soft shadow-card' : 'bg-canvas hover:bg-brand-soft/60'} ${foe && foe !== slug ? 'opacity-50' : ''}`}><Art name={`foe/${FOE_OF(slug)}-one`} w={48} h={44} className="h-14 w-auto shrink-0" /><span className="min-w-0 flex-1"><b className="block truncate">{b(p.name)}</b><m.span aria-hidden="true" className="mt-1.5 flex h-2.5 gap-0.5" initial={{ width: '0%' }} whileInView={{ width: `${Math.max(8, ((e.stopped + e.seen) / most) * 100)}%` }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 70, damping: 17 }}>{e.stopped > 0 && <span className="rounded-full bg-[#e11d48]" style={{ flex: e.stopped }} />}{e.seen > 0 && <span className="rounded-full bg-[#d98a06]" style={{ flex: e.seen }} />}</m.span><span className="mt-1 block text-sm text-soft"><b className="num">{e.stopped}</b> {t('stopped', 'arrêtées')} · <b className="num">{e.seen}</b> {t('observed', 'observées')}</span></span></button></li>) })}</ul>
            : <p className="mt-4 rounded-2xl bg-canvas px-5 py-4 text-soft">{t('Nobody, for now.', 'Personne, pour l\'instant.')}</p>}
        </section>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_1.35fr]">
        <section className="card p-5 sm:p-7" aria-labelledby="fleet">
          <div className="mb-4 flex items-center justify-between"><h2 id="fleet" className="text-2xl font-bold tracking-tight">Agents</h2><Link href={w.to('agents')} className="btn btn-ghost btn-sm">{t('All', 'Tous')}<ArrowRight size={17} className="nudge" /></Link></div>
          <ul className="space-y-1.5">
            {snap.agents.map((a) => (
              <li key={a.id}><Link href={w.to(`agents/${a.slug}`)} className="group flex items-center gap-3 rounded-3xl p-2.5 transition-colors hover:bg-canvas active:bg-canvas"><Sprite id={a.character} size={42} live={a.status === 'active'} className={a.status === 'paused' ? 'opacity-50 grayscale' : ''} />
                <span className="min-w-0 flex-1"><b className="block truncate">{a.name}</b><span className={`text-sm ${a.status === 'paused' ? 'font-semibold text-risk' : 'text-soft'}`}>{a.status === 'paused' ? t('Paused', 'En pause') : `${compact(lang)(a.today.requests)} ${t('requests today', 'requêtes aujourd\'hui')}`}</span></span>
                <Ring lang={lang} score={a.score} size={50} label={t('Robustness', 'Robustesse')} /></Link></li>
            ))}
            {!snap.agents.length && <li className="py-6 text-center text-soft">{t('No agent yet.', 'Aucun agent pour le moment.')}</li>}
          </ul>
        </section>
        <section className="card p-5 sm:p-7" aria-labelledby="live">
          <div className="mb-5 flex items-center justify-between"><h2 id="live" className="text-2xl font-bold tracking-tight">{point || foe ? t('Selected steps', 'Étapes choisies') : t('Happening now', 'En ce moment')}</h2>{(point || foe) && <button type="button" className="chip chip-brand min-h-8" onClick={() => { setBucket(null); setFoe(null) }}>{t('Show all', 'Tout afficher')}<X size={14} /></button>}<Link href={w.to('activity')} className="btn btn-ghost btn-sm">{t('All activity', 'Toute l\'activité')}<ArrowRight size={17} className="nudge" /></Link></div>
          {snap.traces.length && !picks.length ? <p className="rounded-2xl bg-canvas px-5 py-4 text-soft">{t('The details of this moment are no longer on this page.', 'Le détail de ce moment n\'est plus sur cette page.')}</p> : snap.traces.length ? <ul className="min-h-96">{picks.slice(0, 6).map((x, i, l) => <Step key={x.id} trace={x} now={now} last={i === l.length - 1} who={snap.agents.find((a) => a.id === x.agent_id)?.name} />)}</ul> : <div className="flex flex-col items-center py-8 text-center"><Sprite id="nao" size={72} /><p className="mt-3 max-w-xs text-soft">{t('The first request of an agent will appear here within a second.', 'La première requête d\'un agent apparaîtra ici en une seconde.')}</p></div>}
        </section>
      </div>

      <section className="card mt-5 flex flex-col gap-5 p-6 sm:flex-row sm:items-center lg:hidden [@media(display-mode:standalone)]:hidden" aria-labelledby="install">
        <div className="flex min-w-0 flex-1 items-center gap-4"><Sprite id="haru" size={56} /><div><h2 id="install" className="text-xl font-bold">{t('Dojoburo on your phone', 'Dojoburo sur votre téléphone')}</h2><p className="text-soft">{t('One tap away, in its own window.', 'À portée de pouce, dans sa propre fenêtre.')}</p></div></div>
        <InstallButton lang={lang} />
      </section>
    </>
  )
}
