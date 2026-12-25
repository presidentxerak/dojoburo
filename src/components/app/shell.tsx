'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, m } from 'framer-motion'
import { Activity, Bell, ChevronsUpDown, House, LogOut, OctagonX, Play, Settings, ShieldCheck, Swords, Bot, WifiOff } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Logo } from '@/components/ui/logo'
import { InstallButton } from '@/components/ui/install-button'
import { LangSwitch } from '@/components/ui/lang-switch'
import { Sprite } from '@/components/ui/sprite'
import { POSTURE } from '@/content/labels'
import { postureFrom } from '@/engine/posture'
import { href } from '@/lib/i18n'
import { useWorkspace } from './context'
import { Modal } from './ui'

export function Shell({ children, onSwitch, onSignOut }: { children: ReactNode; onSwitch?: (id: string) => void; onSignOut?: () => void }) {
  const w = useWorkspace()
  const { t, snap, b, mode, lang } = w
  const path = usePathname().replace(/^\/(fr|en)(?=\/|$)/, '')
  const view = path.split('/')[2] ?? ''
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const open = snap.alerts.filter((a) => a.status === 'open').length
  const posture = postureFrom(snap.stopped_recently)
  const killed = snap.workspace.kill_switch
  const items = [
    ['', t('Overview', 'Accueil'), House], ['agents', 'Agents', Bot], ['dojo', 'Dojo', Swords], ['guard', t('Guard', 'Garde'), ShieldCheck], ['activity', t('Activity', 'Activité'), Activity],
  ] as const
  const more = [['alerts', t('Alerts', 'Alertes'), Bell], ['settings', t('Settings', 'Réglages'), Settings]] as const
  const flip = async () => { setBusy(true); const r = await w.run(w.actions.setKillSwitch(!killed), killed ? t('The agents are back at work.', 'Les agents reprennent le travail.') : t('Everything is stopped.', 'Tout est arrêté.')); setBusy(false); if (r !== null) setAsk(false) }

  const Nav = ([key, label, Icon]: readonly [string, string, typeof House]) => {
    const on = view === key
    return (
      <Link key={key} href={w.to(key)} aria-current={on ? 'page' : undefined} className={`relative isolate flex min-h-12 items-center gap-3 rounded-2xl px-4 font-semibold transition-colors ${on ? 'text-brand-deep' : 'text-soft hover:text-ink'}`}>
        {on && <m.span layoutId="side" className="absolute inset-0 -z-10 rounded-2xl bg-brand-soft" />}<Icon size={20} />{label}
        {key === 'alerts' && open > 0 && <span className="num ml-auto rounded-full bg-risk px-2 text-xs leading-5 text-white">{open}</span>}
      </Link>
    )
  }
  return (
    <div className="min-h-dvh lg:pl-[284px]">
      {/* --------------------------------------------------- desktop rail */}
      <aside className="fixed inset-y-4 left-4 z-40 hidden w-[252px] flex-col rounded-[32px] overflow-y-auto bg-white p-4 shadow-card lg:flex">
        <Link href={href(lang, '/')} className="mb-4 flex items-center gap-2 px-2 pt-1" aria-label={t('Dojoburo, home', 'Dojoburo, accueil')}><Logo size={34} className="text-brand" /><span className="text-xl font-black tracking-tight">dojoburo</span></Link>
        <Picker onSwitch={onSwitch} />
        <nav className="mt-4 flex flex-col gap-1" aria-label={t('Workspace', 'Espace')}>{items.map(Nav)}<span className="my-2 h-px" />{more.map(Nav)}</nav>
        <InstallButton lang={lang} className="mt-auto pb-3 pt-4" />
        <div className="flex items-center justify-between px-1"><LangSwitch lang={lang} />{onSignOut && <button type="button" onClick={onSignOut} className="btn btn-ghost btn-sm !px-3" aria-label={t('Sign out', 'Se déconnecter')}><LogOut size={18} /></button>}</div>
      </aside>

      {/* ------------------------------------------------------- top bar */}
      <header className="sticky top-0 z-30 px-3 pt-[max(.6rem,env(safe-area-inset-top))] sm:px-6 lg:top-0 lg:px-8 lg:pt-4">
        <div className="glass flex items-center gap-2 rounded-full p-1.5 pl-2.5">
          <Link href={w.to('')} className="flex min-w-0 items-center gap-2 lg:hidden"><Logo size={30} className="shrink-0 text-brand" /><span className="truncate font-bold">{snap.workspace.name}</span></Link>
          <span className={`chip hidden sm:inline-flex ${POSTURE[posture].chip}`} title={b(POSTURE[posture].hint)}><span className="size-2 rounded-full bg-current" />{b(POSTURE[posture].name)}</span>
          {!w.online && <span className="chip chip-warn"><WifiOff size={14} />{t('Offline', 'Hors ligne')}</span>}
          <div className="ml-auto flex items-center gap-1">
            {more.map(([key, label, Icon]) => <Link key={key} href={w.to(key)} aria-label={key === 'alerts' && open ? `${label} (${open})` : label} className={`relative grid size-10 place-items-center rounded-full transition-all active:scale-90 lg:hidden ${view === key ? 'bg-brand-soft text-brand-deep' : 'text-soft'}`}><Icon size={20} />{key === 'alerts' && open > 0 && <span className="num absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-risk px-1 text-[11px] leading-5 text-white">{open > 99 ? '99+' : open}</span>}</Link>)}
            <button type="button" disabled={!w.canWrite} onClick={() => setAsk(true)} className={`btn btn-sm ${killed ? 'btn-primary' : 'btn-risk'} !px-3 sm:!px-4`}>{killed ? <Play size={18} /> : <OctagonX size={18} />}<span className="hidden sm:inline">{killed ? t('Resume', 'Reprendre') : t('Stop everything', 'Tout arrêter')}</span><span className="sr-only sm:hidden">{killed ? t('Resume', 'Reprendre') : t('Stop everything', 'Tout arrêter')}</span></button>
          </div>
        </div>
        <AnimatePresence>
          {killed && <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><p role="alert" className="mt-2 flex items-center gap-3 rounded-3xl bg-risk px-5 py-3 font-semibold text-white"><OctagonX size={20} className="shrink-0" />{t('The kill switch is on: every action of every agent is refused.', 'Le coupe-circuit est activé : chaque action de chaque agent est refusée.')}</p></m.div>}
        </AnimatePresence>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-8 lg:pb-16">
        {mode === 'demo' && <p className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-3xl bg-brand-soft py-2.5 pl-5 pr-2.5 text-brand-deep"><span><b>{t('Demo.', 'Démo.')}</b> {t('The agents and the figures are fictional.', 'Les agents et les chiffres sont fictifs.')}</span><Link href={href(lang, '/login')} className="btn btn-primary btn-sm">{t('Protect my real agents', 'Protéger mes vrais agents')}</Link></p>}
        {children}</main>

      {/* -------------------------------------------------- phone tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(.6rem,env(safe-area-inset-bottom))] lg:hidden" aria-label={t('Workspace', 'Espace')}>
        <div className="glass mx-auto flex max-w-lg justify-between rounded-[28px] p-1.5">
          {items.map(([key, label, Icon]) => {
            const on = view === key
            return <Link key={key} href={w.to(key)} aria-current={on ? 'page' : undefined} className={`relative isolate flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] font-semibold transition-all active:scale-95 ${on ? 'text-brand-deep' : 'text-soft'}`}>{on && <m.span layoutId="tab" className="absolute inset-0 -z-10 rounded-[22px] bg-brand-soft" />}<Icon size={21} />{label}</Link>
          })}
        </div>
      </nav>

      <Modal open={ask} onClose={() => setAsk(false)} lang={lang} title={killed ? t('Resume the agents?', 'Relancer les agents ?') : t('Stop every agent?', 'Arrêter tous les agents ?')}>
        <div className="flex items-start gap-5"><Sprite id="rin" size={72} /><p className="text-lg text-soft">{killed ? t('The guard goes back to its rules. Agents that were paused one by one stay paused.', 'Le garde reprend ses règles. Les agents mis en pause un par un le restent.') : t('From now on, every check is refused, and your kill webhooks are called. You can resume at any time.', 'Dès maintenant, chaque vérification est refusée et vos webhooks d\'arrêt sont appelés. Vous pouvez relancer à tout moment.')}</p></div>
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" className="btn btn-ghost" onClick={() => setAsk(false)}>{t('Cancel', 'Annuler')}</button><button type="button" disabled={busy} className={`btn ${killed ? 'btn-primary' : 'btn-risk'}`} onClick={flip}>{killed ? t('Resume', 'Reprendre') : t('Stop everything', 'Tout arrêter')}</button></div>
      </Modal>
    </div>
  )
}

function Picker({ onSwitch }: { onSwitch?: (id: string) => void }) {
  const { snap, t } = useWorkspace()
  const many = snap.workspaces.length > 1 && onSwitch
  return (
    <div className="relative flex min-h-12 items-center gap-2 rounded-2xl bg-canvas px-4">
      <span className="truncate font-bold">{snap.workspace.name}</span>
      {many && <><ChevronsUpDown size={16} className="ml-auto shrink-0 text-faint" /><select aria-label={t('Change workspace', 'Changer d\'espace')} value={snap.workspace.id} onChange={(e) => onSwitch(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">{snap.workspaces.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></>}
    </div>
  )
}
export const Title = ({ children, lead, action }: { children: ReactNode; lead?: ReactNode; action?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8"><div className="min-w-0"><h1 className="text-[clamp(2.1rem,5.5vw,3.4rem)]">{children}</h1>{lead && <p className="mt-2 max-w-2xl text-soft sm:text-lg">{lead}</p>}</div>{action}</div>
)
