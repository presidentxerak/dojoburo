'use client'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { POSTURE } from '@/content/labels'
import { postureFrom } from '@/engine/posture'
import type { Range } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { compact, int, usd, useNow } from '../format'
import { Title } from '../shell'
import { Step } from '../trace'
import { Count, Ring, Segmented, scoreTone } from '../ui'

const Chart = dynamic(() => import('../chart'), { ssr: false, loading: () => <div className="skeleton h-full" /> })

export function Overview() {
  const w = useWorkspace()
  const { snap, t, b, lang } = w
  const now = useNow()
  const [metric, setMetric] = useState<'traffic' | 'cost'>('traffic')
  const total = snap.series.reduce((a, p) => ({ requests: a.requests + p.requests, stopped: a.stopped + p.stopped, cost: a.cost + p.cost_usd }), { requests: 0, stopped: 0, cost: 0 })
  const scored = snap.agents.filter((a) => a.score !== null)
  const score = scored.length ? Math.round(scored.reduce((n, a) => n + a.score!, 0) / scored.length) : null
  const posture = postureFrom(snap.stopped_recently)
  const waiting = snap.rules.filter((r) => r.mode !== 'enforce' && snap.packs.some((p) => p.slug === r.pack_slug)).length
  const open = snap.alerts.filter((a) => a.status === 'open')
  const period = { 1: t('last hour', 'dernière heure'), 24: t('last 24 hours', '24 dernières heures'), 168: t('last 7 days', '7 derniers jours') }[snap.range]
  const steps: [boolean, string, string][] = [
    [snap.agents.length > 0, t('Create your first agent', 'Créez votre premier agent'), 'agents'], [snap.traces.length > 0, t('Connect it with a key', 'Connectez-le avec une clé'), 'settings'],
    [snap.drills.length > 0 || snap.rules.some((r) => r.tested_at), t('Test it in the dojo', 'Testez-le dans le dojo'), 'dojo'], [snap.rules.some((r) => r.mode === 'enforce'), t('Activate the protection', 'Activez la protection'), 'guard'],
  ]
  const next = steps.find(([ok]) => !ok)
  const say = open.some((a) => a.severity === 'critical') ? t('A critical alert is waiting for you. Start there.', 'Une alerte critique vous attend. Commencez par là.')
    : posture !== 'normal' ? b(POSTURE[posture].hint) : waiting ? t(`${waiting} packs only observe. Test them, then activate them.`, `${waiting} packs ne font qu'observer. Testez-les, puis activez-les.`) : t('Everything is in place. Test again after each change of an agent.', 'Tout est en place. Refaites un test après chaque changement d\'un agent.')
  return (
    <>
      <Title lead={snap.agents.length ? t('What your agents asked for, and what the guard answered.', 'Ce que vos agents ont demandé, et ce que le garde a répondu.') : undefined}>{snap.agents.length ? t('Today at the dojo', 'Aujourd\'hui au dojo') : t('Welcome to the dojo', 'Bienvenue au dojo')}</Title>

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
          <div className="mt-5 h-60 sm:h-72"><Chart data={snap.series} range={snap.range} lang={lang} metric={metric} /></div>
        </section>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
          <section className="card flex items-center gap-5 p-6" aria-labelledby="robust"><Ring score={score} label={t('Robustness', 'Robustesse')} /><div><h2 id="robust" className="text-xl font-bold tracking-tight">{t('Robustness', 'Robustesse')}</h2><p className="mt-1 text-soft">{score === null ? t('Run a complete test in the dojo to get a score.', 'Lancez un test complet dans le dojo pour obtenir un score.') : t('Average of your agents, with the protection active today.', 'Moyenne de vos agents, avec la protection active aujourd\'hui.')}</p><Link href={w.to('dojo')} className="link mt-2 inline-block">{t('Open the dojo', 'Ouvrir le dojo')}</Link></div></section>
          <section className="card flex items-center gap-4 p-6" aria-label={t('Advice from Sora', 'Conseil de Sora')}><Sprite id="sora" size={76} /><p className="font-semibold">{say}</p></section>
        </div>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_1.35fr]">
        <section className="card p-5 sm:p-7" aria-labelledby="fleet">
          <div className="mb-4 flex items-center justify-between"><h2 id="fleet" className="text-2xl font-bold tracking-tight">Agents</h2><Link href={w.to('agents')} className="btn btn-ghost btn-sm">{t('All', 'Tous')}<ArrowRight size={17} className="nudge" /></Link></div>
          <ul className="space-y-1.5">
            {snap.agents.map((a) => (
              <li key={a.id}><Link href={w.to(`agents/${a.slug}`)} className="group flex items-center gap-3 rounded-3xl p-2.5 transition-colors hover:bg-canvas active:bg-canvas"><Sprite id={a.character} size={42} live={a.status === 'active'} className={a.status === 'paused' ? 'opacity-50 grayscale' : ''} />
                <span className="min-w-0 flex-1"><b className="block truncate">{a.name}</b><span className={`text-sm ${a.status === 'paused' ? 'font-semibold text-risk' : 'text-soft'}`}>{a.status === 'paused' ? t('Paused', 'En pause') : `${compact(lang)(a.today.requests)} ${t('requests today', 'requêtes aujourd\'hui')}`}</span></span>
                <span className="num text-xl" style={{ color: scoreTone(a.score) }}>{a.score ?? '?'}</span></Link></li>
            ))}
            {!snap.agents.length && <li className="py-6 text-center text-soft">{t('No agent yet.', 'Aucun agent pour le moment.')}</li>}
          </ul>
        </section>
        <section className="card p-5 sm:p-7" aria-labelledby="live">
          <div className="mb-5 flex items-center justify-between"><h2 id="live" className="text-2xl font-bold tracking-tight">{t('Happening now', 'En ce moment')}</h2><Link href={w.to('activity')} className="btn btn-ghost btn-sm">{t('All activity', 'Toute l\'activité')}<ArrowRight size={17} className="nudge" /></Link></div>
          {snap.traces.length ? <ul className="min-h-96">{snap.traces.slice(0, 6).map((x, i, l) => <Step key={x.id} trace={x} now={now} last={i === l.length - 1} who={snap.agents.find((a) => a.id === x.agent_id)?.name} />)}</ul> : <div className="flex flex-col items-center py-8 text-center"><Sprite id="nao" size={72} /><p className="mt-3 max-w-xs text-soft">{t('The first request of an agent will appear here within a second.', 'La première requête d\'un agent apparaîtra ici en une seconde.')}</p></div>}
        </section>
      </div>
    </>
  )
}
