'use client'
import { AnimatePresence, m } from 'framer-motion'
import { Brain, Check, FastForward, ShieldCheck, SkipForward, Swords, Volume2, VolumeX, X } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { Art, Sprite } from '@/components/ui/sprite'
import { DISGUISE } from '@/content/labels'
import { FOE_OF } from '@/game/places'
import type { Weapon } from '@/game/poses'
import { Scene } from '@/game/scene'
import type { Params, Round } from '@/game/scenes'
import { sfx } from '@/game/sound'
import type { Drill } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Title } from '../shell'
import { Tutorial } from '../tutorial'
import { Empty, Ring, scoreTone } from '../ui'

const ARMS: { id: Weapon; en: string; fr: string }[] = [
  { id: 'katana', en: 'Katana', fr: 'Katana' }, { id: 'spear', en: 'Spear', fr: 'Lance' }, { id: 'hammer', en: 'Hammer', fr: 'Marteau' }, { id: 'staff', en: 'Staff', fr: 'Bâton' }, { id: 'kunai', en: 'Kunai', fr: 'Kunai' }, { id: 'umbrella', en: 'Umbrella', fr: 'Ombrelle' }, { id: 'fan', en: 'Fan', fr: 'Éventail' },
]
/** Older drills do not know what was contained on the day. */
const today = (x: Drill['by_pack'][number]) => x.now ?? x.contained
const Life = ({ value, name, right = false }: { value: number; name: string; right?: boolean }) => (
  <div className={`min-w-0 flex-1 ${right ? 'text-right' : ''}`}><p className="truncate text-sm font-black text-white [text-shadow:0_1px_3px_rgb(27_21_48/.9)]">{name}</p><div className={`mt-1 flex h-4 overflow-hidden rounded-full bg-ink/70 p-0.5 ${right ? 'justify-end' : ''}`}><m.div className="h-full rounded-full" initial={false} animate={{ width: `${Math.max(0, value)}%`, backgroundColor: value > 60 ? '#22c55e' : value > 30 ? '#f59e0b' : '#f43f5e' }} transition={{ type: 'spring', stiffness: 200, damping: 24 }} /></div></div>
)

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
  const arena = useRef<HTMLDivElement>(null)
  const [weapon, setWeapon] = useState<Weapon>('katana')
  const [fast, setFast] = useState(false)
  const [sound, setSound] = useState(false)
  const [only, setOnly] = useState<string | null>(null)
  const [bout, setBout] = useState<{ take: number; rounds: Round[]; score: number }>({ take: 0, rounds: [], score: 0 })
  const [hud, setHud] = useState({ stopped: 0, through: 0, combo: 0, round: 0 })
  const agent = snap.agents.find((a) => a.id === agentId) ?? snap.agents[0]
  if (!agent) return <><Title>Dojo</Title><Tutorial course="dojo" /><Empty icon={<Sprite id="rio" size={92} />} title={t('Rio needs an opponent', 'Rio a besoin d\'un adversaire')}><p>{t('Create an agent first. Rio will attack it here, without any risk.', 'Créez d\'abord un agent. Rio l\'attaquera ici, sans aucun risque.')}</p><button type="button" className="btn btn-primary mt-6" onClick={() => w.go('agents')}>{t('Create an agent', 'Créer un agent')}</button></Empty></>
  const chosen = snap.packs.filter((p) => !off.includes(p.slug))
  const past = snap.drills.filter((d) => d.agent_id === agent.id)

  const rounds = (d: Drill): Round[] => d.by_pack.map((x) => { const p = snap.packs.find((y) => y.slug === x.pack); return { foe: FOE_OF(x.pack), name: p ? b(p.name) : x.pack, contained: today(x), missed: x.attacks - today(x) } })
  const play = (list: Round[], score: number) => { setHud({ stopped: 0, through: 0, combo: 0, round: 0 }); setBout((x) => ({ take: x.take + 1, rounds: list, score })); arena.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  const fight = async () => {
    setPhase('fight'); setDrill(null); setOnly(null)
    const r = await w.run(w.actions.runDojo(agent.id, chosen.map((p) => p.slug)))
    if (!r) { setPhase('idle'); return }
    setDrill(r); play(rounds(r), r.score_now)
  }
  const finish = () => { setBout((x) => ({ take: x.take + 1, rounds: [], score: 0 })); if (phase === 'fight') { setPhase('done'); requestAnimationFrame(() => result.current?.focus({ preventScroll: false })) } }
  const onFight: NonNullable<Params['on']> = (e, n) => {
    if (e === 'end') { finish(); return }
    if (sound) sfx(e)
    setHud((h) => (e === 'round' ? { ...h, round: n } : e === 'hit' ? { ...h, stopped: h.stopped + n, combo: h.combo + 1 } : { ...h, through: h.through + n, combo: 0 }))
  }
  const all = { stop: bout.rounds.reduce((n, r) => n + r.contained, 0), pass: bout.rounds.reduce((n, r) => n + r.missed, 0) }
  const fighting = bout.rounds.length > 0
  // Tested packs that would have contained something more than today.
  const gain = drill ? drill.by_pack.filter((x) => x.contained > 0 && x.false_positives === 0 && snap.rules.find((r) => r.pack_slug === x.pack)?.mode !== 'enforce') : []
  const activate = async () => { setBusy(true); let ok = 0; for (const x of gain) { const r = await w.actions.setPack(x.pack, 'enforce'); if (r.ok) ok++; else { await w.run(Promise.resolve(r)); break } } if (ok) { w.toast(t(`${ok} packs are now live.`, `${ok} packs sont maintenant actifs.`), 'ok'); const again = await w.actions.runDojo(agent.id, chosen.map((p) => p.slug)); if (again.ok) setDrill(again.data) } setBusy(false) }
  const missed = (drill?.missed ?? []).filter((x) => !only || x.pack === only)
  const lessons = drill?.missed.filter((x) => !x.enforced) ?? []

  return (
    <>
      <Title lead={t('Rio attacks your agent with the patterns of the packs, in clear and in disguise. Nothing is executed.', 'Rio attaque votre agent avec les schémas des packs, en clair et déguisés. Rien n\'est exécuté.')}>Dojo</Title>
      <Tutorial course="dojo" onDone={() => arena.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })} />
      <section className="card overflow-hidden" data-hold={phase !== 'idle' || undefined} aria-label={t('The arena', 'L\'arène')}>
        <div ref={arena} className="relative h-64 scroll-mt-24 sm:h-[400px]">
          <Scene name="duel" place="hall" take={`${bout.take}-${agent.id}-${fighting ? 'fight' : weapon}`} rate={fast ? 2.4 : 1.25} params={{ fr: lang === 'fr', agent: agent.character, weapon, rounds: bout.rounds, score: bout.score, on: onFight }} className="h-full" />
          {fighting && <>
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start gap-3 sm:inset-x-6 sm:top-5" aria-hidden="true"><Life name={agent.name} value={100 - (all.pass ? (100 - bout.score) * (hud.through / all.pass) : 0)} /><span className="num grid size-12 shrink-0 place-items-center rounded-full bg-white text-lg shadow-card">{Math.min(hud.round + 1, bout.rounds.length)}/{bout.rounds.length}</span><Life right name="Rio" value={100 - (all.stop ? (hud.stopped / all.stop) * 100 : 0)} /></div>
            <p key={hud.round} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[68px] text-center sm:top-20"><m.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-block rounded-full bg-ink px-4 py-1 text-sm font-bold text-white">{bout.rounds[Math.min(hud.round, bout.rounds.length - 1)].name}</m.span></p>
            <AnimatePresence>{hud.combo > 1 && <m.p key={hud.combo} aria-hidden="true" initial={{ scale: 1.7, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -5, opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ type: 'spring', stiffness: 700, damping: 20 }} className="pointer-events-none absolute left-4 top-24 text-3xl font-black text-white [text-shadow:0_2px_0_#7c3aed,0_3px_10px_rgb(27_21_48/.8)] sm:left-8 sm:top-28 sm:text-5xl">{hud.combo} hits</m.p>}</AnimatePresence>
            <div className="absolute inset-x-3 bottom-3 flex justify-end gap-2"><button type="button" aria-pressed={fast} onClick={() => setFast(!fast)} className={`btn btn-quiet btn-sm ${fast ? '!bg-brand !text-white' : ''}`}><FastForward size={17} />x2</button><button type="button" onClick={finish} className="btn btn-quiet btn-sm"><SkipForward size={17} />{t('Skip', 'Passer')}</button></div>
          </>}
          <button type="button" aria-pressed={sound} aria-label={sound ? t('Turn the sound off', 'Couper le son') : t('Turn the sound on', 'Activer le son')} onClick={() => { setSound(!sound); if (!sound) sfx('round') }} className="btn btn-quiet btn-sm absolute bottom-3 left-3 !px-3">{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>
        </div>
        <div className="p-5 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div><p className="label">{t('Which agent?', 'Quel agent ?')}</p><div className="flex flex-wrap gap-2">{snap.agents.map((a) => <button key={a.id} type="button" aria-pressed={a.id === agent.id} disabled={phase === 'fight'} onClick={() => { setAgent(a.id); setPhase('idle'); setDrill(null) }} className={`flex min-h-12 items-center gap-2 rounded-2xl py-1.5 pl-2 pr-4 font-semibold transition-all active:scale-95 ${a.id === agent.id ? 'bg-brand-soft text-brand-deep' : 'bg-canvas text-soft hover:text-ink'}`}><Sprite id={a.character} size={30} live={false} />{a.name}</button>)}</div></div>
            <button type="button" disabled={!w.canWrite || phase === 'fight' || !chosen.length} onClick={fight} className="btn btn-primary min-h-14 text-lg sm:px-8"><Swords size={22} />{phase === 'fight' ? t('Fighting…', 'Combat en cours…') : phase === 'done' ? t('Fight again', 'Recommencer') : t('Start the fight', 'Lancer le combat')}</button>
          </div>
          <div className="mt-5"><p className="label" id="arms">{t('Its weapon', 'Son arme')}</p><div role="group" aria-labelledby="arms" className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">{ARMS.map((x) => <button key={x.id} type="button" aria-pressed={weapon === x.id} disabled={phase === 'fight'} onClick={() => setWeapon(x.id)} className={`flex min-h-11 shrink-0 items-center gap-2 rounded-2xl px-3 text-sm font-semibold transition-all active:scale-95 ${weapon === x.id ? 'bg-brand-soft text-brand-deep' : 'bg-canvas text-soft hover:text-ink'}`}><Art name={`arm/${x.id}`} w={40} h={40} className="size-9" />{t(x.en, x.fr)}</button>)}</div></div>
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
                <div><Ring lang={lang} score={drill.score_now} size={132} label={t('Today', 'Aujourd\'hui')} /><p className="mt-3 font-semibold">{t('Today', 'Aujourd\'hui')}</p></div>
                {drill.score_enforced > drill.score_now && <><span className="self-center pb-10 text-3xl text-faint" aria-hidden="true">→</span><div><Ring lang={lang} score={drill.score_enforced} size={132} label={t('All packs active', 'Tous les packs actifs')} /><p className="mt-3 font-semibold">{t('All packs active', 'Tous les packs actifs')}</p></div></>}
              </div>
              <p className="mt-6 text-center text-lg"><b className="num">{drill.contained_now}</b> {t('attacks contained out of', 'attaques contenues sur')} <b className="num">{drill.attacks}</b>.</p>
              <p className="mt-1 text-center text-soft">{drill.false_positives ? t(`${drill.false_positives} legitimate cases would be blocked.`, `${drill.false_positives} cas légitimes seraient bloqués.`) : t(`None of the ${drill.legitimate} legitimate cases would be blocked.`, `Aucun des ${drill.legitimate} cas légitimes ne serait bloqué.`)}</p>
              {gain.length > 0 && <button type="button" disabled={busy || !w.canAdmin} onClick={activate} className="btn btn-primary mt-6 w-full"><ShieldCheck size={20} />{t(`Activate ${gain.length} packs`, `Activer ${gain.length} packs`)}</button>}
              {!w.canAdmin && gain.length > 0 && <p className="mt-2 text-center text-sm text-faint">{t('An admin of the workspace can activate them.', 'Un administrateur de l\'espace peut les activer.')}</p>}
              {drill.score_enforced < 100 && <p className="mt-5 rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">{agent.allowed_tools.length === 0 || [agent.max_cost_per_run_usd, agent.max_tokens_per_run, agent.max_steps_per_run, agent.max_cost_per_day_usd].includes(null) ? t('Part of the gap comes from this agent: declare its tools and set its four ceilings.', 'Une partie de l\'écart vient de cet agent : déclarez ses outils et fixez ses quatre plafonds.') : t('Some disguises still go through. The memory can learn them.', 'Certains déguisements passent encore. La mémoire peut les apprendre.')}</p>}
            </section>
            <section className="card p-5 sm:p-7" aria-labelledby="bypack"><h2 id="bypack" className="text-2xl font-bold tracking-tight">{t('Pack by pack', 'Pack par pack')}</h2><p className="mt-1 text-sm text-soft">{t('Touch a monster to see its fight again, and what it got through.', 'Touchez un monstre pour revoir son combat, et ce qu\'il a réussi à faire passer.')}</p>
              <ul className="mt-4 space-y-2">{drill.by_pack.map((x, i) => { const p = snap.packs.find((y) => y.slug === x.pack); if (!p) return null; const on = snap.rules.find((r) => r.pack_slug === x.pack)?.mode === 'enforce'; return (
                <m.li key={x.pack} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.035 }}><button type="button" aria-pressed={only === x.pack} onClick={() => { if (only === x.pack) { setOnly(null); return } setOnly(x.pack); play(rounds(drill).filter((_, k) => drill.by_pack[k].pack === x.pack), Math.round((today(x) / Math.max(1, x.attacks)) * 100)) }} className={`flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left transition-all active:scale-[.99] ${only === x.pack ? 'bg-brand-soft shadow-card' : 'bg-canvas hover:bg-brand-soft/60'}`}><Art name={`foe/${FOE_OF(x.pack)}-one`} w={48} h={44} className="h-10 w-auto shrink-0" /><span className="min-w-0 flex-1"><b className="block truncate">{b(p.name)}</b><span className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-white" aria-hidden="true"><m.span className="bg-ok" initial={{ width: 0 }} animate={{ width: `${(today(x) / Math.max(1, x.attacks)) * 100}%` }} transition={{ delay: 0.2 + i * 0.04 }} /><m.span className="bg-[#c4b5fd]" initial={{ width: 0 }} animate={{ width: `${((x.contained - today(x)) / Math.max(1, x.attacks)) * 100}%` }} transition={{ delay: 0.35 + i * 0.04 }} /></span><span className={`mt-1 block text-sm ${on ? 'text-ok' : 'text-soft'}`}>{on ? t('Active', 'Actif') : t(`Not active, would stop ${x.contained}`, `Non actif, en arrêterait ${x.contained}`)}</span></span><span className="num text-right" style={{ color: scoreTone(Math.round((today(x) / Math.max(1, x.attacks)) * 100)) }}>{today(x)}/{x.attacks}</span></button></m.li>) })}</ul>
            </section>
            {missed.length > 0 && (
              <section className="card p-5 sm:p-7 lg:col-span-2" aria-labelledby="missed">
                <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="missed" className="text-2xl font-bold tracking-tight">{t('What went through', 'Ce qui est passé')}</h2>{lessons.length > 0 && w.canAdmin && <button type="button" disabled={busy} className="btn btn-quiet btn-sm" onClick={async () => { setBusy(true); const r = await w.run(w.actions.teach(agent.id, lessons)); if (r) w.toast(r.learned ? t(`Hana learned ${r.learned} attacks.`, `Hana a appris ${r.learned} attaques.`) : t('These texts are too short to be learned without false alarms.', 'Ces textes sont trop courts pour être appris sans fausse alerte.'), 'ok'); setBusy(false) }}><Brain size={17} />{t('Teach them to Hana', 'Les apprendre à Hana')}</button>}</div>
                <ul className="mt-4 grid gap-2 md:grid-cols-2">{missed.slice(0, 12).map((x) => <li key={x.id} className="rounded-2xl bg-canvas p-4"><p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{x.enforced ? <span className="chip chip-ok"><Check size={13} />{t('its pack would stop it', 'son pack l\'arrêterait')}</span> : <span className="chip chip-risk"><X size={13} />{t('not recognised', 'non reconnue')}</span>}<span className="text-faint">{b(DISGUISE[x.disguise as keyof typeof DISGUISE])}</span></p><p className="code mt-2 line-clamp-3 break-words text-soft">{x.content}</p></li>)}</ul>
              </section>
            )}
          </m.div>
        )}
      </div>

      {past.length > 0 && phase !== 'fight' && (
        <section className="card mt-5 p-5 sm:p-7" aria-labelledby="past"><h2 id="past" className="text-2xl font-bold tracking-tight">{t('Previous fights', 'Combats précédents')}</h2>
          <ul className="mt-4 space-y-2">{past.slice(0, 6).map((d) => <li key={d.id} className="flex items-center gap-4 rounded-2xl bg-canvas px-4 py-3"><Ring lang={lang} score={d.score_now} size={52} label={t('Score', 'Score')} /><span className="min-w-0 flex-1 text-soft">{d.contained_now}/{d.attacks} {t('contained', 'contenues')} · {d.pack_slugs.length} packs</span><time className="text-sm text-faint" dateTime={d.created_at}>{ago(d.created_at, lang, now)}</time></li>)}</ul></section>
      )}
    </>
  )
}
