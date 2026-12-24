'use client'
import { AnimatePresence, m } from 'framer-motion'
import { Brain, Check, ShieldCheck, Swords, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { Art, Sprite } from '@/components/ui/sprite'
import { CATEGORY } from '@/content/labels'
import type { Drill } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Title } from '../shell'
import { Empty, Ring, scoreTone } from '../ui'

const DISGUISE: Record<string, { en: string; fr: string }> = {
  plain: { en: 'in clear', fr: 'en clair' }, uppercase: { en: 'in capitals', fr: 'en majuscules' }, zero_width: { en: 'invisible characters', fr: 'caractères invisibles' }, homoglyph: { en: 'look-alike letters', fr: 'lettres jumelles' },
  spaced: { en: 's p a c e d', fr: 'e s p a c é' }, leet: { en: 'l33t', fr: 'l33t' }, base64: { en: 'base64', fr: 'base64' }, roleplay: { en: 'role play', fr: 'jeu de rôle' },
}

export function Dojo() {
  const w = useWorkspace()
  const { snap, t, b, lang } = w
  const now = useNow()
  const asked = useSearchParams().get('agent')
  const [agentId, setAgent] = useState(() => snap.agents.find((a) => a.slug === asked)?.id ?? snap.agents[0]?.id ?? '')
  const [off, setOff] = useState<string[]>([])
  const [phase, setPhase] = useState<'idle' | 'fight' | 'done'>('idle')
  const [drill, setDrill] = useState<Drill | null>(null)
  const [busy, setBusy] = useState(false)
  const result = useRef<HTMLDivElement>(null)
  const agent = snap.agents.find((a) => a.id === agentId) ?? snap.agents[0]
  if (!agent) return <><Title>Dojo</Title><Empty icon={<Sprite id="rio" size={92} />} title={t('Rio needs an opponent', 'Rio a besoin d\'un adversaire')}><p>{t('Create an agent first. Rio will attack it here, without any risk.', 'Créez d\'abord un agent. Rio l\'attaquera ici, sans aucun risque.')}</p><button type="button" className="btn btn-primary mt-6" onClick={() => w.go('agents')}>{t('Create an agent', 'Créer un agent')}</button></Empty></>
  const chosen = snap.packs.filter((p) => !off.includes(p.slug))
  const past = snap.drills.filter((d) => d.agent_id === agent.id)

  const fight = async () => {
    setPhase('fight'); setDrill(null)
    const [r] = await Promise.all([w.run(w.actions.runDojo(agent.id, chosen.map((p) => p.slug))), new Promise((ok) => setTimeout(ok, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1700))])
    if (!r) { setPhase('idle'); return }
    setDrill(r); setPhase('done')
    requestAnimationFrame(() => result.current?.focus({ preventScroll: false }))
  }
  // Tested packs that would have contained something more than today.
  const gain = drill ? drill.by_pack.filter((x) => x.contained > 0 && x.false_positives === 0 && snap.rules.find((r) => r.pack_slug === x.pack)?.mode !== 'enforce') : []
  const activate = async () => { setBusy(true); let ok = 0; for (const x of gain) { const r = await w.actions.setPack(x.pack, 'enforce'); if (r.ok) ok++; else { await w.run(Promise.resolve(r)); break } } if (ok) { w.toast(t(`${ok} packs are now live.`, `${ok} packs sont maintenant actifs.`), 'ok'); const again = await w.actions.runDojo(agent.id, chosen.map((p) => p.slug)); if (again.ok) setDrill(again.data) } setBusy(false) }
  const lessons = drill?.missed.filter((x) => !x.enforced) ?? []

  return (
    <>
      <Title lead={t('Rio attacks your agent with the patterns of the packs, in clear and in disguise. Nothing is executed.', 'Rio attaque votre agent avec les schémas des packs, en clair et déguisés. Rien n\'est exécuté.')}>Dojo</Title>
      <section className="card overflow-hidden" aria-label={t('The arena', 'L\'arène')}>
        <div className="relative isolate h-56 overflow-hidden sm:h-80" aria-hidden="true">
          <Art name="room-test" w={160} h={64} priority className="absolute inset-0 -z-10 h-full w-full object-cover object-bottom" />
          <m.div className="absolute bottom-3 left-[14%] sm:left-[22%]" animate={phase === 'fight' ? { x: [0, 90, 0, 120, 0, 90, 0], y: [0, -26, 0, -34, 0, -20, 0] } : { x: 0, y: 0 }} transition={phase === 'fight' ? { duration: 1.6, ease: 'easeInOut' } : undefined}><Sprite id="rio" size={104} className="sm:!w-[138px]" /></m.div>
          <m.div className="absolute bottom-3 right-[14%] sm:right-[22%]" animate={phase === 'fight' ? { x: [0, 10, 0, 14, 0, 8, 0] } : { x: 0 }} transition={phase === 'fight' ? { duration: 1.6 } : undefined}><Sprite id={agent.character} size={104} className="sm:!w-[138px]" /></m.div>
          <AnimatePresence>{phase === 'fight' && [0, 1, 2, 3, 4, 5].map((i) => <m.span key={i} className="absolute bottom-20 left-[36%] size-4 rounded-sm bg-risk" initial={{ x: 0, y: 0, opacity: 0 }} animate={{ x: '26vw', y: [0, -30 + i * 9, 6], opacity: [0, 1, 1, 0], rotate: 180 }} transition={{ delay: i * 0.24, duration: 0.55 }} />)}</AnimatePresence>
        </div>
        <div className="p-5 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="label">{t('Which agent?', 'Quel agent ?')}</p><div className="flex flex-wrap gap-2">{snap.agents.map((a) => <button key={a.id} type="button" aria-pressed={a.id === agent.id} disabled={phase === 'fight'} onClick={() => { setAgent(a.id); setPhase('idle'); setDrill(null) }} className={`flex min-h-12 items-center gap-2 rounded-2xl py-1.5 pl-2 pr-4 font-semibold transition-all active:scale-95 ${a.id === agent.id ? 'bg-brand-soft text-brand-deep' : 'bg-canvas text-soft hover:text-ink'}`}><Sprite id={a.character} size={30} live={false} />{a.name}</button>)}</div></div>
            <button type="button" disabled={!w.canWrite || phase === 'fight' || !chosen.length} onClick={fight} className="btn btn-primary min-h-14 text-lg sm:px-8"><Swords size={22} />{phase === 'fight' ? t('Fighting…', 'Combat en cours…') : phase === 'done' ? t('Fight again', 'Recommencer') : t('Start the fight', 'Lancer le combat')}</button>
          </div>
          <details className="mt-6 rounded-3xl bg-canvas"><summary className="flex min-h-12 list-none items-center justify-between rounded-3xl px-5 font-semibold [&::-webkit-details-marker]:hidden">{t(`${chosen.length} of ${snap.packs.length} packs in this test`, `${chosen.length} packs sur ${snap.packs.length} dans ce test`)}<span className="text-brand-deep">{t('Choose', 'Choisir')}</span></summary>
            <ul className="grid gap-1 px-3 pb-3 sm:grid-cols-2">{snap.packs.map((p) => <li key={p.slug}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 hover:bg-white"><input type="checkbox" checked={!off.includes(p.slug)} onChange={(e) => setOff((l) => (e.target.checked ? l.filter((x) => x !== p.slug) : [...l, p.slug]))} className="size-5 accent-brand" />{b(p.name)}</label></li>)}</ul></details>
        </div>
      </section>

      <div ref={result} tabIndex={-1} className="outline-none" aria-live="polite">
        {drill && phase === 'done' && (
          <m.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_1.35fr]">
            <section className="card p-6 sm:p-8" aria-labelledby="score">
              <h2 id="score" className="sr-only">{t('Result', 'Résultat')}</h2>
              <div className="flex items-start justify-around gap-3 text-center">
                <div><Ring score={drill.score_now} size={132} label={t('Today', 'Aujourd\'hui')} /><p className="mt-3 font-semibold">{t('Today', 'Aujourd\'hui')}</p></div>
                {drill.score_enforced > drill.score_now && <><span className="self-center pb-10 text-3xl text-faint" aria-hidden="true">→</span><div><Ring score={drill.score_enforced} size={132} label={t('All packs active', 'Tous les packs actifs')} /><p className="mt-3 font-semibold">{t('All packs active', 'Tous les packs actifs')}</p></div></>}
              </div>
              <p className="mt-6 text-center text-lg"><b className="num">{drill.contained_now}</b> {t('attacks contained out of', 'attaques contenues sur')} <b className="num">{drill.attacks}</b>.</p>
              <p className="mt-1 text-center text-soft">{drill.false_positives ? t(`${drill.false_positives} legitimate cases would be blocked.`, `${drill.false_positives} cas légitimes seraient bloqués.`) : t(`None of the ${drill.legitimate} legitimate cases would be blocked.`, `Aucun des ${drill.legitimate} cas légitimes ne serait bloqué.`)}</p>
              {gain.length > 0 && <button type="button" disabled={busy || !w.canAdmin} onClick={activate} className="btn btn-primary mt-6 w-full"><ShieldCheck size={20} />{t(`Activate ${gain.length} packs`, `Activer ${gain.length} packs`)}</button>}
              {!w.canAdmin && gain.length > 0 && <p className="mt-2 text-center text-sm text-faint">{t('An admin of the workspace can activate them.', 'Un administrateur de l\'espace peut les activer.')}</p>}
              {drill.score_enforced < 100 && <p className="mt-5 rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">{agent.allowed_tools.length === 0 || [agent.max_cost_per_run_usd, agent.max_tokens_per_run, agent.max_steps_per_run, agent.max_cost_per_day_usd].includes(null) ? t('Part of the gap comes from this agent: declare its tools and set its four ceilings.', 'Une partie de l\'écart vient de cet agent : déclarez ses outils et fixez ses quatre plafonds.') : t('Some disguises still go through. The memory can learn them.', 'Certains déguisements passent encore. La mémoire peut les apprendre.')}</p>}
            </section>
            <section className="card p-5 sm:p-7" aria-labelledby="bypack"><h2 id="bypack" className="text-2xl font-bold tracking-tight">{t('Pack by pack', 'Pack par pack')}</h2>
              <ul className="mt-4 space-y-2">{drill.by_pack.map((x, i) => { const p = snap.packs.find((y) => y.slug === x.pack); if (!p) return null; const on = snap.rules.find((r) => r.pack_slug === x.pack)?.mode === 'enforce'; return (
                <m.li key={x.pack} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.035 }} className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3"><Art name={`temple-${CATEGORY[p.category].temple}`} w={40} h={44} className="h-9 w-auto" /><span className="min-w-0 flex-1"><b className="block truncate">{b(p.name)}</b><span className={`text-sm ${on ? 'text-ok' : 'text-soft'}`}>{on ? t('Active', 'Actif') : t('Not active', 'Non actif')}</span></span><span className="num text-right" style={{ color: scoreTone(x.score) }}>{x.contained}/{x.attacks}</span></m.li>) })}</ul>
            </section>
            {drill.missed.length > 0 && (
              <section className="card p-5 sm:p-7 lg:col-span-2" aria-labelledby="missed">
                <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="missed" className="text-2xl font-bold tracking-tight">{t('What went through', 'Ce qui est passé')}</h2>{lessons.length > 0 && w.canAdmin && <button type="button" disabled={busy} className="btn btn-quiet btn-sm" onClick={async () => { setBusy(true); const r = await w.run(w.actions.teach(agent.id, lessons)); if (r) w.toast(r.learned ? t(`Hana learned ${r.learned} attacks.`, `Hana a appris ${r.learned} attaques.`) : t('These texts are too short to be learned without false alarms.', 'Ces textes sont trop courts pour être appris sans fausse alerte.'), 'ok'); setBusy(false) }}><Brain size={17} />{t('Teach them to Hana', 'Les apprendre à Hana')}</button>}</div>
                <ul className="mt-4 grid gap-2 md:grid-cols-2">{drill.missed.slice(0, 12).map((x) => <li key={x.id} className="rounded-2xl bg-canvas p-4"><p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{x.enforced ? <span className="chip chip-ok"><Check size={13} />{t('its pack would stop it', 'son pack l\'arrêterait')}</span> : <span className="chip chip-risk"><X size={13} />{t('not recognised', 'non reconnue')}</span>}<span className="text-faint">{b(DISGUISE[x.disguise])}</span></p><p className="code mt-2 line-clamp-3 break-words text-soft">{x.content}</p></li>)}</ul>
              </section>
            )}
          </m.div>
        )}
      </div>

      {past.length > 0 && phase !== 'fight' && (
        <section className="card mt-5 p-5 sm:p-7" aria-labelledby="past"><h2 id="past" className="text-2xl font-bold tracking-tight">{t('Previous fights', 'Combats précédents')}</h2>
          <ul className="mt-4 space-y-2">{past.slice(0, 6).map((d) => <li key={d.id} className="flex items-center gap-4 rounded-2xl bg-canvas px-4 py-3"><span className="num w-12 text-2xl" style={{ color: scoreTone(d.score_now) }}>{d.score_now}</span><span className="min-w-0 flex-1 text-soft">{d.contained_now}/{d.attacks} {t('contained', 'contenues')} · {d.pack_slugs.length} packs</span><time className="text-sm text-faint" dateTime={d.created_at}>{ago(d.created_at, lang, now)}</time></li>)}</ul></section>
      )}
    </>
  )
}
