'use client'
import Link from 'next/link'
import { KeyRound, Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { confirmFactor, removeFactor, setPassword, signOutEverywhere, startFactor } from '@/app/actions/account'
import { cancelInvite, createKey, deleteWorkspace, getSettings, invite, renameWorkspace, revokeKey, setMember, type SettingsData } from '@/app/actions/workspace'
import { CopyButton } from '@/components/ui/code'
import { InstallButton } from '@/components/ui/install-button'
import { LangSwitch } from '@/components/ui/lang-switch'
import { Sprite } from '@/components/ui/sprite'
import { PLANS } from '@/content/plans'
import { href } from '@/lib/i18n'
import type { Role } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Title } from '../shell'
import { Field, Modal } from '../ui'
import { PlanPanel } from './plan'

const Panel = ({ id, title, lead, children, action }: { id: string; title: string; lead?: string; children: ReactNode; action?: ReactNode }) => (
  <section className="card p-6 sm:p-8" aria-labelledby={id}><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id={id} className="text-2xl font-bold tracking-tight">{title}</h2>{lead && <p className="mt-1 max-w-xl text-soft">{lead}</p>}</div>{action}</div><div className="mt-5">{children}</div></section>
)

export function SettingsView() {
  const w = useWorkspace()
  const { t, lang } = w
  if (w.mode === 'demo') return (
    <><Title>{t('Settings', 'Réglages')}</Title><section className="card flex flex-col items-center p-8 text-center sm:p-12"><Sprite id="haru" size={96} /><h2 className="mt-5 text-3xl">{t('Your keys, your team, your rules', 'Vos clés, votre équipe, vos règles')}</h2><p className="mt-3 max-w-lg text-soft">{t('In a real workspace, this is where you create API keys, invite your team, turn on the second factor and read the audit log.', 'Dans un vrai espace, c\'est ici que vous créez les clés API, invitez votre équipe, activez le second facteur et lisez le journal d\'audit.')}</p><Link href={href(lang, '/login')} className="btn btn-primary mt-7">{t('Create my workspace', 'Créer mon espace')}</Link><div className="mt-7 lg:hidden"><LangSwitch lang={lang} /><InstallButton lang={lang} /></div></section></>
  )
  return <LiveSettings />
}

function LiveSettings() {
  const w = useWorkspace()
  const { t, lang, snap, run } = w
  const now = useNow()
  const [data, setData] = useState<SettingsData | null>(null)
  const [failed, setFailed] = useState(false)
  const [fresh, setFresh] = useState<{ key?: string; link?: string } | null>(null)
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [erase, setErase] = useState(false)
  const load = useCallback(async () => { try { const r = await getSettings(); if (r.ok) setData(r.data); else setFailed(true) } catch { setFailed(true) } }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])
  const roles: Record<Role, string> = { owner: t('Owner', 'Propriétaire'), admin: t('Admin', 'Administrateur'), member: t('Member', 'Membre'), viewer: t('Viewer', 'Lecteur') }
  const form = (fn: (f: FormData, el: HTMLFormElement) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const el = e.currentTarget; await fn(new FormData(el), el) }
  if (!data) return <><Title>{t('Settings', 'Réglages')}</Title>{failed ? <p className="card p-8 text-center text-soft">{t('The settings could not be loaded.', 'Les réglages n\'ont pas pu être chargés.')} <button type="button" className="link" onClick={() => { setFailed(false); void load() }}>{t('Try again', 'Réessayer')}</button></p> : <div className="space-y-5">{[180, 220, 160].map((h) => <div key={h} className="skeleton !rounded-[28px]" style={{ height: h }} />)}</div>}</>
  const full = data.members.length + data.invites.length >= (PLANS.find((p) => p.id === snap.workspace.plan) ?? PLANS[0]).members
  return (
    <>
      <Title lead={data.email}>{t('Settings', 'Réglages')}</Title>
      <div className="space-y-5">
        {w.canAdmin && (
          <Panel id="keys" title={t('API keys', 'Clés API')} lead={t('One key per server. It is shown once, then only its digest remains.', 'Une clé par serveur. Elle s\'affiche une fois, puis seule son empreinte reste.')}>
            <form className="flex flex-col gap-3 sm:flex-row" onSubmit={form(async (f, el) => { const r = await run(createKey(String(f.get('name')))); if (r) { setFresh({ key: r.key }); el.reset(); void load() } })}><label className="flex-1"><span className="sr-only">{t('Name of the key', 'Nom de la clé')}</span><input name="name" required maxLength={60} placeholder={t('Production server', 'Serveur de production')} className="field" autoComplete="off" /></label><button type="submit" className="btn btn-primary"><Plus size={18} />{t('Create a key', 'Créer une clé')}</button></form>
            <ul className="mt-4 space-y-2">{data.keys.map((k) => <li key={k.id} className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3"><KeyRound size={18} className={k.revoked_at ? 'text-faint' : 'text-brand'} /><span className="min-w-0 flex-1"><b className={`block truncate ${k.revoked_at ? 'text-faint line-through' : ''}`}>{k.name}</b><span className="text-sm text-soft"><code className="code">{k.prefix}…</code> · {k.revoked_at ? t('revoked', 'révoquée') : k.last_used_at ? `${t('used', 'utilisée')} ${ago(k.last_used_at, lang, now)}` : t('never used', 'jamais utilisée')}</span></span>{!k.revoked_at && <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { if ((await run(revokeKey(k.id), t('Key revoked. It is refused from now on.', 'Clé révoquée. Elle est refusée dès maintenant.'))) !== null) void load() }}>{t('Revoke', 'Révoquer')}</button>}</li>)}{!data.keys.length && <li className="text-soft">{t('No key yet.', 'Aucune clé pour le moment.')}</li>}</ul>
          </Panel>
        )}
        <Panel id="account" title={t('Your account', 'Votre compte')} lead={t('Protected by the database, not only by the screen.', 'Protégé par la base de données, pas seulement par l\'écran.')}>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl bg-canvas p-5"><h3 className="flex items-center gap-2 text-lg"><ShieldCheck size={20} className={data.factors.length ? 'text-ok' : 'text-warn'} />{t('Second factor', 'Second facteur')}</h3><p className="mt-1 text-soft">{data.factors.length ? t('On. A code is asked at each sign-in.', 'Activé. Un code est demandé à chaque connexion.') : t('Off. Add an authenticator app: a stolen password will not be enough.', 'Désactivé. Ajoutez une application d\'authentification : un mot de passe volé ne suffira plus.')}</p>
              {data.factors.length ? <button type="button" className="btn btn-ghost btn-sm mt-3 -ml-3" onClick={async () => { if ((await run(removeFactor(data.factors[0].id), t('Second factor removed.', 'Second facteur retiré.'))) !== null) void load() }}>{t('Turn off', 'Désactiver')}</button> : <button type="button" className="btn btn-primary btn-sm mt-4" onClick={async () => { const r = await run(startFactor()); if (r) setFactor(r) }}>{t('Turn on', 'Activer')}</button>}</div>
            <form className="rounded-3xl bg-canvas p-5" onSubmit={form(async (f, el) => { if ((await run(setPassword(String(f.get('password'))), t('Password saved.', 'Mot de passe enregistré.'))) !== null) el.reset() })}><Field id="pw" label={t('Password (optional)', 'Mot de passe (facultatif)')} hint={t('Twelve characters or more. The email link always works.', 'Douze caractères ou plus. Le lien par e-mail fonctionne toujours.')}><input id="pw" name="password" type="password" minLength={12} maxLength={200} required autoComplete="new-password" className="field !bg-white" /></Field><div className="mt-3 flex flex-wrap gap-2"><button type="submit" className="btn btn-quiet btn-sm">{t('Save', 'Enregistrer')}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => run(signOutEverywhere(), t('Your other sessions are closed.', 'Vos autres sessions sont fermées.'))}>{t('Close my other sessions', 'Fermer mes autres sessions')}</button></div></form>
          </div>
        </Panel>
        <PlanPanel billing={data.billing} open={data.open} onChange={load} />
        <Panel id="team" title={t('Team', 'Équipe')}>
          <ul className="space-y-2">{data.members.map((x) => <li key={x.user_id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas px-4 py-3"><span className="min-w-0 flex-1 basis-40 truncate font-semibold">{x.email}{x.me && <span className="ml-2 text-sm font-normal text-faint">{t('(you)', '(vous)')}</span>}</span>{w.isOwner && !x.me ? <select aria-label={`${t('Role of', 'Rôle de')} ${x.email}`} value={x.role} onChange={async (e) => { await run(setMember(x.user_id, e.target.value), t('Role changed.', 'Rôle modifié.')); void load() }} className="min-h-10 rounded-full bg-white px-3 font-semibold">{(Object.keys(roles) as Role[]).map((r) => <option key={r} value={r}>{roles[r]}</option>)}</select> : <span className="chip">{roles[x.role]}</span>}{(x.me ? x.role !== 'owner' : w.canAdmin && x.role !== 'owner') && <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { if ((await run(setMember(x.user_id, 'remove'))) !== null) { if (x.me) location.reload(); else void load() } }}>{x.me ? t('Leave', 'Quitter') : t('Remove', 'Retirer')}</button>}</li>)}
            {data.invites.map((x) => <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-canvas px-4 py-3 text-soft"><span className="min-w-0 flex-1 truncate">{x.email} · {t('invited', 'invité')}</span><button type="button" aria-label={`${t('Cancel the invitation of', 'Annuler l\'invitation de')} ${x.email}`} className="grid size-10 place-items-center rounded-full hover:bg-white" onClick={async () => { await run(cancelInvite(x.id)); void load() }}><Trash2 size={16} /></button></li>)}</ul>
          {w.canAdmin && full && <p className="mt-4 text-soft">{t('Your plan has no seat left. A larger one lets you invite.', 'Votre formule n\'a plus de place. Une formule supérieure permet d\'inviter.')} <a href="#plan" className="link">{t('See the plans', 'Voir les formules')}</a></p>}
          {w.canAdmin && !full && <form className="mt-4 flex flex-col gap-3 sm:flex-row" onSubmit={form(async (f, el) => { const r = await run(invite(String(f.get('email')), String(f.get('role')))); if (r) { setFresh({ link: `${location.origin}${href(lang, '/invite')}#${r.token}` }); el.reset(); void load() } })}><label className="flex-1"><span className="sr-only">E-mail</span><input name="email" type="email" required placeholder="name@company.com" className="field" autoComplete="off" /></label><select name="role" defaultValue="member" aria-label={t('Role', 'Rôle')} className="field sm:!w-44">{(['admin', 'member', 'viewer'] as const).map((r) => <option key={r} value={r}>{roles[r]}</option>)}</select><button type="submit" className="btn btn-quiet"><UserPlus size={18} />{t('Invite', 'Inviter')}</button></form>}
        </Panel>
        <Panel id="space" title={t('Workspace', 'Espace')}>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={form(async (f) => { if ((await run(renameWorkspace(String(f.get('name'))), t('Renamed.', 'Renommé.'))) !== null) w.reload() })}><label className="flex-1"><span className="sr-only">{t('Name', 'Nom')}</span><input name="name" key={snap.workspace.name} defaultValue={snap.workspace.name} required minLength={2} maxLength={60} disabled={!w.canAdmin} className="field" /></label>{w.canAdmin && <button type="submit" className="btn btn-quiet">{t('Rename', 'Renommer')}</button>}</form>
          <div className="mt-5 flex flex-wrap items-center gap-3 lg:hidden"><LangSwitch lang={lang} /></div>
          {w.isOwner && <button type="button" className="btn btn-ghost btn-sm mt-4 -ml-3 !text-risk" onClick={() => setErase(true)}><Trash2 size={16} />{t('Delete this workspace', 'Supprimer cet espace')}</button>}
        </Panel>
        {w.canAdmin && <Panel id="audit" title={t('Audit log', 'Journal d\'audit')} lead={t('Who changed what. Nobody can edit it, not even the owner.', 'Qui a changé quoi. Personne ne peut le modifier, pas même le propriétaire.')}>
          {data.audit.length ? <ol className="max-h-96 space-y-1 overflow-y-auto pr-1" tabIndex={0} aria-label={t('Audit log', 'Journal d\'audit')}>{data.audit.map((a) => <li key={a.id} className="rounded-2xl px-4 py-2.5 odd:bg-canvas"><p className="flex flex-wrap items-baseline gap-x-2"><code className="code text-brand-deep">{a.action}</code><b className="break-all">{a.target}</b><time dateTime={a.created_at} className="ml-auto text-sm text-faint">{ago(a.created_at, lang, now)}</time></p><p className="break-words text-sm text-soft">{a.who}{Object.keys(a.detail).length > 0 && ` · ${Object.entries(a.detail).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ').slice(0, 220)}`}</p></li>)}</ol> : <p className="text-soft">{t('Nothing yet.', 'Rien pour le moment.')}</p>}
        </Panel>}
      </div>

      <Modal open={!!fresh} onClose={() => setFresh(null)} lang={lang} title={fresh?.key ? t('Copy your key now', 'Copiez votre clé maintenant') : t('Send this link', 'Envoyez ce lien')}>
        <p className="text-lg text-soft">{fresh?.key ? t('It will not be shown again. Put it in the environment of your server, never in a browser.', 'Elle ne sera plus affichée. Placez-la dans l\'environnement de votre serveur, jamais dans un navigateur.') : t('It works once, for seven days, for this address only.', 'Il fonctionne une fois, pendant sept jours, pour cette adresse uniquement.')}</p>
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-soft p-2 pl-4"><code className="code min-w-0 flex-1 select-all break-all">{fresh?.key ?? fresh?.link}</code><CopyButton text={fresh?.key ?? fresh?.link ?? ''} lang={lang} className="bg-white" /></p>
        <div className="mt-6 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => setFresh(null)}>{t('Done', 'C\'est fait')}</button></div>
      </Modal>
      <Modal open={!!factor} onClose={() => setFactor(null)} lang={lang} title={t('Scan, then type the code', 'Scannez, puis tapez le code')}>
        {factor && <form onSubmit={form(async (f) => { if ((await run(confirmFactor(factor.id, String(f.get('code')).replace(/\s/g, '')), t('Second factor on.', 'Second facteur activé.'))) !== null) { setFactor(null); void load() } })}>
          <div className="flex flex-col items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={factor.qr} alt={t('Code to scan with your authenticator app', 'Code à scanner avec votre application d\'authentification')} width={200} height={200} className="rounded-3xl bg-white p-3 shadow-card" /><p className="text-center text-sm text-soft">{t('Cannot scan it? Type this key:', 'Impossible de scanner ? Tapez cette clé :')} <code className="code select-all break-all font-semibold">{factor.secret}</code></p></div>
          <div className="mt-5"><Field id="totp" label={t('Six-digit code', 'Code à six chiffres')}><input id="totp" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required className="field num text-center !text-2xl tracking-[.3em]" /></Field></div>
          <button type="submit" className="btn btn-primary mt-5 w-full">{t('Turn on', 'Activer')}</button></form>}
      </Modal>
      <Modal open={erase} onClose={() => setErase(false)} lang={lang} title={t('Delete this workspace?', 'Supprimer cet espace ?')}>
        <form onSubmit={form(async (f) => { if ((await run(deleteWorkspace(String(f.get('confirm'))))) !== null) location.assign(href(lang, '/dashboard')) })}><p className="text-lg text-soft">{t('Agents, traces, keys, alerts: everything is erased at once, and cannot be recovered.', 'Agents, traces, clés, alertes : tout est effacé d\'un coup et ne peut pas être récupéré.')}</p><div className="mt-5"><Field id="confirm" label={t(`Type ${snap.workspace.name} to confirm`, `Tapez ${snap.workspace.name} pour confirmer`)}><input id="confirm" name="confirm" required autoComplete="off" className="field" /></Field></div><div className="mt-6 flex justify-end gap-3"><button type="button" className="btn btn-ghost" onClick={() => setErase(false)}>{t('Cancel', 'Annuler')}</button><button type="submit" className="btn btn-risk">{t('Delete everything', 'Tout supprimer')}</button></div></form>
      </Modal>
    </>
  )
}
