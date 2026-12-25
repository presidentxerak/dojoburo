'use client'
import Link from 'next/link'
import { useDeferredValue, useState } from 'react'
import { Brain, Eye, FilePlus2, PowerOff, ShieldCheck, Trash2 } from 'lucide-react'
import { deleteCustomPack, saveCustomPack, setAutoImmunity } from '@/app/actions/workspace'
import { Sprite } from '@/components/ui/sprite'
import { ACTION, POSTURE, SEVERITY, SHORT } from '@/content/labels'
import { postureFrom } from '@/engine/posture'
import { ACTIONS, type Action, type Mode } from '@/engine/types'
import { Scene } from '@/game/scene'
import { PLACE_OF } from '@/game/places'
import { href } from '@/lib/i18n'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Title } from '../shell'
import { Tutorial } from '../tutorial'
import { Modal, Segmented, Switch } from '../ui'

const SAMPLE = `slug: custom-refunds
version: 1.0.0
name: { en: Refund limits, fr: Limites de remboursement }
description: { en: No refund above 200 without a human., fr: Aucun remboursement au-dessus de 200 sans un humain. }
category: custom
severity: high
recommended_action: block
mapping_owasp: ["ASI02"]
mapping_eu_ai_act: ["Art. 14"]
is_public: false
rule_definition:
  rules:
    - id: RF-01
      title: { en: Refund above the limit, fr: Remboursement au-dessus de la limite }
      stages: [tool_call]
      tool: { names: ["refund*"] }
      match: { any: ['"amount"\\s*:\\s*([2-9]\\d{2}|\\d{4,})'] }
  tests:
    - { id: big, expect: contain, stage: tool_call, tool: { name: refund_order, args: '{"amount": 900}' } }
    - { id: small, expect: allow, stage: tool_call, tool: { name: refund_order, args: '{"amount": 40}' } }
`

export function Guard() {
  const w = useWorkspace()
  const { snap, t, b, lang } = w
  const now = useNow()
  const [query, setQuery] = useState('')
  const q = useDeferredValue(query.trim().toLowerCase())
  const [writing, setWriting] = useState(false)
  const [source, setSource] = useState(SAMPLE)
  const [busy, setBusy] = useState(false)
  const posture = postureFrom(snap.stopped_recently)
  const packs = snap.packs.filter((p) => !q || `${b(p.name)} ${b(p.description)} ${p.slug} ${p.mapping_owasp.join(' ')}`.toLowerCase().includes(q))
  const live = snap.rules.filter((r) => r.mode === 'enforce' && snap.packs.some((p) => p.slug === r.pack_slug)).length
  const count = snap.memories.filter((x) => x.mode === 'enforce').length
  const save = async () => { setBusy(true); const r = await w.run(saveCustomPack(source), t('Pack added, in observation.', 'Pack ajouté, en observation.')); setBusy(false); if (r) { setWriting(false); w.reload() } }
  return (
    <>
      <Title lead={t('The same rules as in the dojo, applied before each action.', 'Les mêmes règles que dans le dojo, appliquées avant chaque action.')} action={w.mode === 'live' && w.canAdmin && <button type="button" className="btn btn-quiet" onClick={() => setWriting(true)}><FilePlus2 size={19} />{t('New pack', 'Nouveau pack')}</button>}>{t('The guard', 'Le garde')}</Title>
      <Tutorial course="guard" />
      <div className="mb-6 grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <section className="card flex items-center gap-5 p-6 sm:p-7"><Sprite id="rin" size={92} /><div><p className="num text-4xl leading-none">{live}<span className="text-xl text-faint"> / {snap.packs.length}</span></p><p className="mt-1 font-semibold">{t('packs active in production', 'packs actifs en production')}</p><p className="mt-1 text-sm text-soft">{t('The others observe and block nothing.', 'Les autres observent et ne bloquent rien.')}</p></div></section>
        <section className="card p-6 sm:p-7" aria-labelledby="posture"><h2 id="posture" className="flex items-center gap-2 text-xl font-bold tracking-tight">{t('Posture', 'Posture')}<span className={`chip ${POSTURE[posture].chip}`}>{b(POSTURE[posture].name)}</span></h2><p className="mt-2 text-soft">{b(POSTURE[posture].hint)}</p><p className="mt-2 text-sm text-faint"><span className="num">{snap.stopped_recently}</span> {t('attacks stopped in the last minutes. The guard tightens at 8, then at 25, and relaxes alone.', 'attaques arrêtées ces dernières minutes. Le garde se durcit à 8, puis à 25, et se relâche seul.')}</p></section>
      </div>
      <label className="mb-5 block"><span className="sr-only">{t('Search a pack', 'Chercher un pack')}</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search a pack, a risk, a code…', 'Chercher un pack, un risque, un code…')} className="field !rounded-full !bg-white shadow-card" /></label>
      <ul className="grid gap-5 lg:grid-cols-2">
        {packs.map((p) => {
          const r = snap.rules.find((x) => x.pack_slug === p.slug)
          const mode: Mode = r?.mode ?? 'off'
          const stale = r?.tested_version && r.tested_version !== p.version
          const set = (m: Mode, action?: Action | null) => w.run(w.actions.setPack(p.slug, m, action), action !== undefined ? t('Response changed.', 'Réponse modifiée.') : m === 'enforce' ? `${b(p.name)} ${t('is live.', 'est actif.')}` : m === 'shadow' ? `${b(p.name)} ${t('only observes.', 'observe seulement.')}` : `${b(p.name)} ${t('is off.', 'est éteint.')}`)
          return (
            <li key={p.slug}><article className="card flex h-full flex-col overflow-hidden">
              <div className="relative"><Scene name={p.slug} place={PLACE_OF(p.slug)} still={mode === 'off'} params={{ fr: lang === 'fr', verdict: b(SHORT[r?.action_override ?? p.recommended_action]) }} className={`h-40 transition-[filter,opacity] duration-500 sm:h-48 ${mode === 'off' ? 'opacity-50 grayscale' : mode === 'shadow' ? 'saturate-[.6]' : ''}`} />
                <span className={`chip absolute left-3 top-3 shadow-card ${mode === 'enforce' ? 'chip-ok' : mode === 'shadow' ? 'chip-warn' : ''}`}>{mode === 'enforce' ? <ShieldCheck size={14} /> : mode === 'shadow' ? <Eye size={14} /> : <PowerOff size={14} />}{mode === 'enforce' ? t('On guard', 'En garde') : mode === 'shadow' ? t('Observes', 'Observe') : t('Asleep', 'Au repos')}</span></div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1"><h2 className="text-xl font-bold leading-tight tracking-tight">{p.is_public ? <Link href={href(lang, `/threats/${p.slug}`)} className="hover:text-brand-deep">{b(p.name)}</Link> : b(p.name)}</h2><p className="mt-1 flex flex-wrap gap-1.5"><span className={`chip ${SEVERITY[p.severity].chip}`}>{b(SEVERITY[p.severity].name)}</span><span className="chip">v{p.version}</span>{p.mapping_owasp.slice(0, 2).map((x) => <span key={x} className="chip hidden sm:inline-flex">{x}</span>)}</p></div>
                <Switch on={mode === 'enforce'} disabled={!w.canAdmin || (!r?.tested_at && mode !== 'enforce')} onChange={(on) => set(on ? 'enforce' : 'shadow')} label={`${b(p.name)}: ${t('active in production', 'actif en production')}`} /></div>
              <p className="mt-3 text-soft">{b(p.description)}</p>
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                <Segmented<Mode> label={t('Mode', 'Mode')} value={mode} onChange={(m) => set(m)} options={[{ value: 'off', label: t('Off', 'Éteint'), disabled: !w.canAdmin }, { value: 'shadow', label: t('Observe', 'Observer'), disabled: !w.canAdmin }, { value: 'enforce', label: t('Active', 'Actif'), disabled: !w.canAdmin || !r?.tested_at }]} />
                <label className="ml-auto flex items-center gap-2 text-sm"><span className="sr-only sm:not-sr-only sm:text-faint">{t('Response', 'Réponse')}</span><select value={r?.action_override ?? ''} disabled={!w.canAdmin} onChange={(e) => set(mode, (e.target.value || null) as Action | null)} className="min-h-10 rounded-full bg-canvas px-3 font-semibold disabled:opacity-50"><option value="">{t('Recommended', 'Recommandée')} ({b(ACTION[p.recommended_action].name).toLowerCase()})</option>{ACTIONS.map((a) => <option key={a} value={a}>{b(ACTION[a].name)}</option>)}</select></label>
                {!p.is_public && w.canAdmin && <button type="button" aria-label={`${t('Delete', 'Supprimer')} ${b(p.name)}`} className="grid size-10 place-items-center rounded-full text-soft hover:bg-risk-soft hover:text-risk" onClick={async () => { if ((await w.run(deleteCustomPack(p.slug), t('Pack deleted.', 'Pack supprimé.'))) !== null) w.reload() }}><Trash2 size={17} /></button>}
              </div>
              <p className="mt-3 text-sm text-faint">{r?.tested_at ? <>{t('Tested', 'Testé')} {ago(r.tested_at, lang, now)}, {t('score', 'score')} <b className="num">{r.tested_score}</b>{stale && <> · <Link href={w.to('dojo')} className="link">{t(`version ${p.version} arrived since, test it again`, `la version ${p.version} est arrivée depuis, testez à nouveau`)}</Link></>}</> : <Link href={w.to('dojo')} className="link">{t('Test it in the dojo to activate it', 'Testez-le dans le dojo pour l\'activer')}</Link>}</p>
            </div></article></li>
          )
        })}
      </ul>
      {!packs.length && <p className="py-12 text-center text-soft">{t('No pack matches.', 'Aucun pack ne correspond.')}</p>}

      <section className="card mt-6 p-5 sm:p-8" aria-labelledby="memory">
        <div className="flex flex-wrap items-center gap-5"><Sprite id="hana" size={80} /><div className="min-w-0 flex-1 basis-64"><h2 id="memory" className="text-2xl font-bold tracking-tight">{t('Immune memory', 'Mémoire immunitaire')}</h2><p className="mt-1 text-soft">{t('Fingerprints of the attacks already met. A variant is recognised even if no written rule sees it.', 'Les empreintes des attaques déjà rencontrées. Une variante est reconnue même si aucune règle écrite ne la voit.')}</p></div>
          <div className="flex items-center gap-3"><span className="text-sm font-semibold">{t('Learn by itself', 'Apprendre seule')}</span><Switch on={snap.workspace.auto_immunity} disabled={!w.canAdmin || w.mode === 'demo'} label={t('Learn by itself', 'Apprendre seule')} onChange={async (on) => { if ((await w.run(setAutoImmunity(on))) !== null) w.reload() }} /></div></div>
        {snap.memories.length ? <>
          <p className="mt-5 text-sm text-faint"><Brain size={15} className="mr-1.5 inline" />{t(`${count} block, ${snap.memories.length - count} are being confirmed. A fingerprint blocks after three confirmed encounters.`, `${count} bloquent, ${snap.memories.length - count} sont en cours de confirmation. Une empreinte bloque après trois rencontres confirmées.`)}</p>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">{snap.memories.slice(0, 12).map((x) => <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-canvas p-3 pl-4"><span className="min-w-0 flex-1"><span className="code line-clamp-1 break-all text-soft">{x.sample || t('(no excerpt)', '(sans extrait)')}</span><span className="text-sm text-faint">{x.origin === 'dojo' ? t('learned in the dojo', 'apprise dans le dojo') : t('learned in production', 'apprise en production')} · <span className="num">{x.hits}</span> {t('encounters', 'rencontres')}</span></span>{w.canAdmin && <><Switch on={x.mode === 'enforce'} label={t('This fingerprint blocks', 'Cette empreinte bloque')} onChange={(on) => w.run(w.actions.setMemory(x.id, on ? 'enforce' : 'shadow'))} /><button type="button" aria-label={t('Forget this attack', 'Oublier cette attaque')} className="grid size-10 place-items-center rounded-full text-soft hover:bg-white" onClick={() => w.run(w.actions.setMemory(x.id, 'forget'), t('Forgotten.', 'Oubliée.'))}><Trash2 size={16} /></button></>}</li>)}</ul>
        </> : <p className="mt-5 rounded-2xl bg-canvas px-5 py-4 text-soft">{t('Empty for now. It fills with the first contained injection, or from the dojo.', 'Vide pour l\'instant. Elle se remplit avec la première injection contenue, ou depuis le dojo.')}</p>}
      </section>

      <Modal open={writing} onClose={() => setWriting(false)} lang={lang} title={t('Write a pack', 'Écrire un pack')} wide>
        <p className="text-soft">{t('Its tests run before it is accepted. The identifier starts with custom-.', 'Ses tests s\'exécutent avant qu\'il ne soit accepté. L\'identifiant commence par custom-.')} <Link href={href(lang, '/docs#packs')} className="link">{t('See the format', 'Voir le format')}</Link></p>
        <label htmlFor="pack-src" className="sr-only">YAML</label><textarea id="pack-src" value={source} onChange={(e) => setSource(e.target.value)} rows={16} spellCheck={false} autoCapitalize="none" className="field code mt-4 !text-[13px]" />
        <div className="mt-5 flex justify-end gap-3"><button type="button" className="btn btn-ghost" onClick={() => setWriting(false)}>{t('Cancel', 'Annuler')}</button><button type="button" disabled={busy} className="btn btn-primary" onClick={save}>{t('Test and add', 'Tester et ajouter')}</button></div>
      </Modal>
    </>
  )
}
