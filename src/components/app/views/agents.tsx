'use client'
import Link from 'next/link'
import { ArrowLeft, Pause, Pencil, Play, Plus, Swords, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { FACES } from '@/content/crew'
import type { Agent, AgentInput } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { compact, usd, useNow } from '../format'
import { Title } from '../shell'
import { Tutorial } from '../tutorial'
import { Step } from '../trace'
import { Dial, Empty, Field, Modal, Ring } from '../ui'
import { ConnectPanel } from './connect'
import { WebhookPanel } from './webhook'

export function Agents() {
  const w = useWorkspace()
  const { snap, t, lang } = w
  const [creating, setCreating] = useState(false)
  return (
    <>
      <Title lead={t('Each agent has its tools, its ceilings and its own switch.', 'Chaque agent a ses outils, ses plafonds et son propre interrupteur.')} action={w.canWrite && <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={19} />{t('New agent', 'Nouvel agent')}</button>}>Agents</Title>
      <Tutorial course="agents" onDone={() => { if (w.canWrite) setCreating(true) }} />
      {snap.agents.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {snap.agents.map((a) => (
            <li key={a.id}>
              <article className={`card card-live flex h-full flex-col p-6 ${a.status === 'paused' ? 'ring-4 ring-risk/15' : ''}`}>
                <div className="flex items-start justify-between"><Sprite id={a.character} size={70} live={a.status === 'active'} className={`hop ${a.status === 'paused' ? 'opacity-60 grayscale' : ''}`} /><span className="relative z-10"><Ring lang={lang} score={a.score} size={72} label={t('Robustness', 'Robustesse')} /></span></div>
                <h2 className="mt-4 text-2xl font-bold tracking-tight"><Link href={w.to(`agents/${a.slug}`)} className="after:absolute after:inset-0 after:rounded-[28px]">{a.name}</Link></h2>
                <p className="mt-1 line-clamp-2 text-soft">{a.purpose || a.slug}</p>
                <dl className="mt-auto grid grid-cols-3 gap-2 pt-5 text-sm"><div><dt className="text-faint">{t('Requests', 'Requêtes')}</dt><dd className="num text-lg">{compact(lang)(a.today.requests)}</dd></div><div><dt className="text-faint">{t('Stopped', 'Arrêtées')}</dt><dd className="num text-lg text-risk">{compact(lang)(a.today.stopped)}</dd></div><div><dt className="text-faint">{t('Cost', 'Coût')}</dt><dd className="num text-lg">{usd(lang)(a.today.cost_usd)}</dd></div></dl>
                <div className="relative z-10 mt-4"><StatusButton agent={a} /></div>
              </article>
            </li>
          ))}
        </ul>
      ) : <Empty icon={<Sprite id="yumi" size={92} />} title={t('No agent at the dojo yet', 'Aucun agent au dojo pour le moment')}><p>{t('An agent is the program you want to protect: a support bot, a coding assistant, an automation.', 'Un agent est le programme que vous voulez protéger : un assistant client, un assistant de code, une automatisation.')}</p>{w.canWrite && <button type="button" className="btn btn-primary mt-6" onClick={() => setCreating(true)}><Plus size={19} />{t('Create an agent', 'Créer un agent')}</button>}</Empty>}
      <AgentForm open={creating} onClose={() => setCreating(false)} />
    </>
  )
}

function StatusButton({ agent }: { agent: Agent }) {
  const w = useWorkspace()
  const { t } = w
  const [busy, setBusy] = useState(false)
  const paused = agent.status === 'paused'
  const flip = async () => { setBusy(true); await w.run(w.actions.setAgentStatus(agent.id, paused ? 'active' : 'paused'), paused ? `${agent.name} ${t('is back at work.', 'reprend le travail.')}` : `${agent.name} ${t('is paused.', 'est en pause.')}`); setBusy(false) }
  return (
    <div className="flex items-center justify-between gap-3">
      <p className={`min-w-0 text-sm font-semibold ${paused ? 'text-risk' : 'text-ok'}`}>{paused ? `${t('Paused', 'En pause')}${agent.paused_reason && agent.paused_reason !== 'manual' ? ` · ${agent.paused_reason}` : ''}` : t('Active', 'Actif')}</p>
      <button type="button" disabled={busy || !w.canWrite} onClick={flip} className={`btn btn-sm ${paused ? 'btn-primary' : 'btn-quiet'}`}>{paused ? <Play size={16} /> : <Pause size={16} />}{paused ? t('Resume', 'Reprendre') : t('Pause', 'Mettre en pause')}</button>
    </div>
  )
}

export function AgentDetail({ slug }: { slug: string }) {
  const w = useWorkspace()
  const { snap, t, lang } = w
  const now = useNow()
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const a = snap.agents.find((x) => x.slug === slug)
  const traces = useMemo(() => snap.traces.filter((x) => x.agent_id === a?.id), [snap.traces, a?.id])
  const runs = useMemo(() => { const g = new Map<string, typeof traces>(); for (const x of traces) g.set(x.run_id, [...(g.get(x.run_id) ?? []), x]); return [...g].slice(0, 8) }, [traces])
  if (!a) return <Empty icon={<Sprite id="rin" size={92} />} title={t('This agent does not exist', 'Cet agent n\'existe pas')}><Link href={w.to('agents')} className="btn btn-quiet mt-4">{t('Back to the agents', 'Retour aux agents')}</Link></Empty>
  const caps: [string, string][] = [
    [t('Cost per run', 'Coût par exécution'), a.max_cost_per_run_usd === null ? '' : usd(lang)(a.max_cost_per_run_usd)], [t('Tokens per run', 'Tokens par exécution'), a.max_tokens_per_run === null ? '' : compact(lang)(a.max_tokens_per_run)],
    [t('Steps per run', 'Étapes par exécution'), a.max_steps_per_run === null ? '' : String(a.max_steps_per_run)], [t('Cost per day', 'Coût par jour'), a.max_cost_per_day_usd === null ? '' : usd(lang)(a.max_cost_per_day_usd)],
  ]
  const spent = a.max_cost_per_day_usd ? Math.min(1, a.today.cost_usd / a.max_cost_per_day_usd) : null
  return (
    <>
      <Link href={w.to('agents')} className="btn btn-ghost btn-sm -ml-3 mb-3"><ArrowLeft size={18} />Agents</Link>
      <section className="card p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <Sprite id={a.character} size={104} live={a.status === 'active'} className={a.status === 'paused' ? 'opacity-60 grayscale' : ''} />
          <div className="min-w-0 flex-1"><h1 className="text-[clamp(2rem,5vw,3.2rem)]">{a.name}</h1><p className="mt-2 text-soft sm:text-lg">{a.purpose}</p><p className="mt-2 flex flex-wrap gap-2"><code className="chip code">{a.slug}</code>{a.model && <span className="chip">{a.model}</span>}</p></div>
          <Ring lang={lang} score={a.score} size={128} label={t('Robustness', 'Robustesse')} />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-2"><div className="mr-auto min-w-56"><StatusButton agent={a} /></div><Link href={`${w.to('dojo')}?agent=${a.slug}`} className="btn btn-quiet btn-sm"><Swords size={17} />{t('Test', 'Tester')}</Link>{w.canWrite && <button type="button" onClick={() => setEditing(true)} className="btn btn-quiet btn-sm"><Pencil size={16} />{t('Edit', 'Modifier')}</button>}{w.canAdmin && <button type="button" onClick={() => setRemoving(true)} className="btn btn-ghost btn-sm" aria-label={t('Delete this agent', 'Supprimer cet agent')}><Trash2 size={18} /></button>}</div>
      </section>
      {w.mode === 'live' && <ConnectPanel key={a.id} agent={a} last={traces[0]?.created_at ?? null} />}
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-5 sm:p-7" aria-labelledby="runs"><h2 id="runs" className="text-2xl font-bold tracking-tight">{t('Step by step', 'Pas à pas')}</h2>
          {runs.length ? <div className="mt-5 space-y-7">{runs.map(([run, list]) => <div key={run || 'none'}><h3 className="mb-3 text-sm font-semibold text-faint">{run ? <>{t('Run', 'Exécution')} <code className="code">{run}</code></> : t('Without a run', 'Hors exécution')}</h3><ul>{list.map((x, i) => <Step key={x.id} trace={x} now={now} last={i === list.length - 1} />)}</ul></div>)}</div> : <p className="py-10 text-center text-soft">{t('Nothing yet. Connect this agent with a key, then send a message.', 'Rien pour le moment. Connectez cet agent avec une clé, puis envoyez un message.')}</p>}
        </section>
        <div className="space-y-5">
          <section className="card p-6" aria-labelledby="caps"><div className="flex items-center gap-3"><Sprite id="ume" size={44} /><h2 id="caps" className="text-xl font-bold tracking-tight">{t('Ceilings', 'Plafonds')}</h2></div>
            <dl className="mt-4 space-y-2">{caps.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-soft">{k}</dt><dd className={v ? 'num' : 'font-semibold text-warn'}>{v || t('No limit', 'Aucune limite')}</dd></div>)}</dl>
            {spent !== null && <div className="mt-5 flex items-center gap-4 rounded-3xl bg-canvas p-4"><Dial value={Math.round(spent * 100)} suffix="%" size={92} color={spent > 0.8 ? '#e11d48' : spent > 0.5 ? '#d97706' : '#7c3aed'} label={t('Daily budget used', 'Budget quotidien utilisé')} meaning={spent > 0.8 ? t('Almost out', 'Presque fini') : t('Fine', 'Correct')} marks={[50, 80]} /><p className="text-sm text-soft"><b className="num block text-xl text-ink">{usd(lang)(a.today.cost_usd)}</b>{t('spent today', 'dépensés aujourd\'hui')}</p></div>}
            {caps.some(([, v]) => !v) && <p className="mt-4 rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">{t('A loop cannot be cut on a limit that does not exist.', 'Une boucle ne peut pas être coupée sur une limite qui n\'existe pas.')}</p>}
          </section>
          <section className="card p-6" aria-labelledby="tools"><h2 id="tools" className="text-xl font-bold tracking-tight">{t('Allowed tools', 'Outils autorisés')}</h2>{a.allowed_tools.length ? <ul className="mt-4 flex flex-wrap gap-2">{a.allowed_tools.map((x) => <li key={x} className="chip code">{x}</li>)}</ul> : <p className="mt-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">{t('No list declared: the guard cannot refuse an unknown tool.', 'Aucune liste déclarée : le garde ne peut pas refuser un outil inconnu.')}</p>}</section>
          {w.mode === 'live' && w.canAdmin && <WebhookPanel agent={a} />}
        </div>
      </div>
      <AgentForm open={editing} onClose={() => setEditing(false)} agent={a} />
      <Modal open={removing} onClose={() => setRemoving(false)} lang={lang} title={t(`Delete ${a.name}?`, `Supprimer ${a.name} ?`)}><p className="text-lg text-soft">{t('Its traces and alerts are erased with it. The program that uses this identifier will be refused.', 'Ses traces et ses alertes sont effacées avec lui. Le programme qui utilise cet identifiant sera refusé.')}</p><div className="mt-7 flex justify-end gap-3"><button type="button" className="btn btn-ghost" onClick={() => setRemoving(false)}>{t('Cancel', 'Annuler')}</button><button type="button" className="btn btn-risk" onClick={async () => { const r = await w.run(w.actions.deleteAgent(a.id), t('Agent deleted.', 'Agent supprimé.')); if (r !== null) w.go('agents') }}>{t('Delete', 'Supprimer')}</button></div></Modal>
    </>
  )
}

const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
const number = (v: FormDataEntryValue | null) => { const n = Number(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return v && Number.isFinite(n) && n > 0 ? n : null }

function AgentForm({ open, onClose, agent }: { open: boolean; onClose: () => void; agent?: Agent }) {
  const w = useWorkspace()
  const { t, lang } = w
  const [face, setFace] = useState(agent?.character ?? 'yumi')
  const [name, setName] = useState(agent?.name ?? '')
  const [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const input: AgentInput = {
      name: name.trim(), slug: agent?.slug ?? (slug || slugify(name)), character: face, purpose: String(f.get('purpose') ?? '').trim(), model: String(f.get('model') ?? '').trim(),
      allowed_tools: [...new Set(String(f.get('tools') ?? '').split(/[\s,;]+/).filter(Boolean))], max_cost_per_run_usd: number(f.get('cost')), max_tokens_per_run: number(f.get('tokens')) && Math.round(number(f.get('tokens'))!), max_steps_per_run: number(f.get('steps')) && Math.round(number(f.get('steps'))!), max_cost_per_day_usd: number(f.get('day')),
      kill_webhook_url: String(f.get('webhook') ?? '').trim() || null,
    }
    setBusy(true)
    const r = await w.run(w.actions.saveAgent(input, agent?.id), agent ? t('Saved.', 'Enregistré.') : t('Welcome to the dojo.', 'Bienvenue au dojo.'))
    setBusy(false)
    if (r) { onClose(); if (!agent) w.go(`agents/${r.slug}`) }
  }
  const caps = [['cost', t('Cost per run, in dollars', 'Coût par exécution, en dollars'), agent ? agent.max_cost_per_run_usd : 0.5, 'decimal'], ['tokens', t('Tokens per run', 'Tokens par exécution'), agent ? agent.max_tokens_per_run : 20000, 'numeric'], ['steps', t('Steps per run', 'Étapes par exécution'), agent ? agent.max_steps_per_run : 25, 'numeric'], ['day', t('Cost per day, in dollars', 'Coût par jour, en dollars'), agent ? agent.max_cost_per_day_usd : 10, 'decimal']] as const
  return (
    <Modal open={open} onClose={onClose} lang={lang} title={agent ? t('Edit the agent', 'Modifier l\'agent') : t('New agent', 'Nouvel agent')} wide>
      <form onSubmit={submit} className="space-y-6">
        <fieldset><legend className="label">{t('Its face', 'Son visage')}</legend>
          <div className="no-bar -mx-6 flex gap-1 overflow-x-auto px-6 py-1 sm:mx-0 sm:px-0">{FACES.map((f) => <label key={f} className={`grid shrink-0 cursor-pointer place-items-center rounded-2xl p-2 transition-all ${face === f ? 'bg-brand-soft ring-3 ring-brand/40' : 'hover:bg-canvas'}`}><input type="radio" name="face" value={f} checked={face === f} onChange={() => setFace(f)} className="sr-only" aria-label={f} /><Sprite id={f} size={44} live={face === f} /></label>)}</div></fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="a-name" label={t('Name', 'Nom')}><input id="a-name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="field" /></Field>
          <Field id="a-slug" label={t('Identifier, used in your code', 'Identifiant, utilisé dans votre code')}><input id="a-slug" value={agent?.slug ?? (slug || slugify(name))} disabled={!!agent} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} maxLength={48} required autoComplete="off" autoCapitalize="none" className="field code disabled:opacity-60" /></Field>
        </div>
        <Field id="a-purpose" label={t('What it does', 'Ce qu\'il fait')}><textarea id="a-purpose" name="purpose" rows={2} maxLength={280} defaultValue={agent?.purpose} className="field" /></Field>
        <Field id="a-tools" label={t('Tools it may use', 'Outils qu\'il peut utiliser')} hint={t('One per line. A star stands for anything: github.* allows every GitHub tool.', 'Un par ligne. L\'étoile remplace n\'importe quoi : github.* autorise tous les outils GitHub.')}><textarea id="a-tools" name="tools" rows={3} defaultValue={agent?.allowed_tools.join('\n')} spellCheck={false} autoCapitalize="none" placeholder={'search_orders\nsend_email'} className="field code !text-[15px]" /></Field>
        <fieldset><legend className="label">{t('Ceilings. Empty means no limit.', 'Plafonds. Vide signifie aucune limite.')}</legend><div className="grid gap-4 sm:grid-cols-2">{caps.map(([k, label, v, mode]) => <div key={k}><label htmlFor={`a-${k}`} className="mb-1 block text-sm text-soft">{label}</label><input id={`a-${k}`} name={k} inputMode={mode} defaultValue={v ?? ''} className="field num" /></div>)}</div></fieldset>
        <div className="grid gap-5 sm:grid-cols-2"><Field id="a-model" label={t('Model (optional)', 'Modèle (facultatif)')}><input id="a-model" name="model" maxLength={80} defaultValue={agent?.model} className="field" autoComplete="off" /></Field>
          {w.mode === 'live' && <Field id="a-hook" label={t('Kill webhook (optional)', 'Webhook d\'arrêt (facultatif)')}><input id="a-hook" name="webhook" type="url" maxLength={500} placeholder="https://" defaultValue={agent?.kill_webhook_url ?? ''} className="field" autoComplete="off" /></Field>}</div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" className="btn btn-ghost" onClick={onClose}>{t('Cancel', 'Annuler')}</button><button type="submit" disabled={busy} className="btn btn-primary">{agent ? t('Save', 'Enregistrer') : t('Create the agent', 'Créer l\'agent')}</button></div>
      </form>
    </Modal>
  )
}
