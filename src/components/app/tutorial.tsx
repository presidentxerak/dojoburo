'use client'
import dynamic from 'next/dynamic'
import { GraduationCap, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { useWorkspace } from './context'
import { Modal } from './ui'

export type Course = 'agents' | 'dojo' | 'guard' | 'account'
/** The lessons use the real engine: it is only downloaded when one is opened. */
const Lessons = dynamic(() => import('./lessons'), { ssr: false, loading: () => <div className="skeleton h-96 rounded-3xl" /> })

const listeners = new Set<() => void>()
const memory = new Set<string>()
const name = (c: string) => `dojo-tutorial-${c}`
const seen = (c: string) => { if (memory.has(c)) return true; try { return localStorage.getItem(name(c)) === '1' } catch { return false } }
const mark = (c: string) => { memory.add(c); try { localStorage.setItem(name(c), '1') } catch { /* private browsing: remembered for this visit */ } for (const l of listeners) l() }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

/** Offered in full on the first visit, then a single button in the same place. */
export function Tutorial({ course, onDone }: { course: Exclude<Course, 'account'>; onDone?: () => void }) {
  const { t, lang } = useWorkspace()
  const [open, setOpen] = useState(false)
  const done = useSyncExternalStore(subscribe, () => seen(course), () => true)
  const [face, title, line] = {
    agents: ['haru', t('Create an agent', 'Créer un agent'), t('Its tools, its ceilings, its connection.', 'Ses outils, ses plafonds, sa connexion.')],
    dojo: ['rio', t('The dojo', 'Le dojo'), t('Launch attacks, read a score, activate a pack.', 'Lancez des attaques, lisez un score, activez un pack.')],
    guard: ['rin', t('The guard', 'Le garde'), t('Observe, block, remember, stop everything.', 'Observer, bloquer, retenir, tout arrêter.')],
  }[course] as [string, string, string]
  const close = () => { setOpen(false); mark(course) }
  return (
    <>
      {done ? <button type="button" onClick={() => setOpen(true)} className="btn btn-quiet btn-sm mb-5"><GraduationCap size={18} />{t('Tutorial', 'Tutoriel')}</button> : (
        <aside aria-label={t('Tutorial', 'Tutoriel')} className="card card-live mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 p-5 pr-14 sm:p-6 sm:pr-16">
          <Sprite id={face} size={56} />
          <p className="min-w-0 flex-1 basis-48"><b className="block text-lg">{t('Learn by doing, in one minute', 'Apprenez en pratiquant, en une minute')}</b><span className="text-soft">{line}</span></p>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-primary relative z-10"><GraduationCap size={19} />{t('Start the tutorial', 'Lancer le tutoriel')}</button>
          <button type="button" onClick={() => mark(course)} aria-label={t('Hide the tutorial', 'Masquer le tutoriel')} className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full text-soft hover:bg-canvas"><X size={18} /></button>
        </aside>
      )}
      <Modal open={open} onClose={close} lang={lang} title={title} wide><Lessons course={course} onDone={() => { close(); onDone?.() }} /></Modal>
    </>
  )
}

/**
 * The second lock, shown by itself on the very first visit of an account that has none, then recalled by a card until it is set or put away.
 * The dialog outlives the card: setting the lock must not close the page that says so.
 */
export function AccountGuide() {
  const { t, lang, snap } = useWorkspace()
  const [open, setOpen] = useState(false)
  const id = snap.account?.id ?? '', bare = !!snap.account && !snap.account.secured
  const shown = `account-${id}`, hidden = `account-hidden-${id}`
  const put = useSyncExternalStore(subscribe, () => seen(hidden), () => true)
  // Marked when it opens: whatever happens next, it never comes back by itself.
  useEffect(() => { if (!bare || seen(shown)) return; const timer = setTimeout(() => { mark(shown); setOpen(true) }, 700); return () => clearTimeout(timer) }, [bare, shown])
  const close = () => setOpen(false)
  return (
    <>
      {bare && !put && (
        <aside aria-label={t('Protect your account', 'Protégez votre compte')} className="card card-live mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 p-5 pr-14 sm:p-6 sm:pr-16">
          <Sprite id="rin" size={56} />
          <p className="min-w-0 flex-1 basis-48"><b className="block text-lg">{t('Your account has only one lock', 'Votre compte n\'a qu\'un seul verrou')}</b><span className="text-soft">{t('Turn on two-factor authentication, in one minute.', 'Activez la double authentification, en une minute.')}</span></p>
          <button type="button" onClick={() => setOpen(true)} className="btn btn-primary relative z-10"><ShieldCheck size={19} />{t('Protect my account', 'Protéger mon compte')}</button>
          <button type="button" onClick={() => mark(hidden)} aria-label={t('Hide this reminder', 'Masquer ce rappel')} className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full text-soft hover:bg-canvas"><X size={18} /></button>
        </aside>
      )}
      <Modal open={open} onClose={close} lang={lang} title={t('Two-factor authentication', 'La double authentification')} wide><Lessons course="account" onDone={close} /></Modal>
    </>
  )
}
/** The same lesson, asked for: from the settings, and in the demo. */
export function AccountLesson({ onDone }: { onDone?: () => void }) {
  const { t, lang } = useWorkspace()
  const [open, setOpen] = useState(false)
  const close = () => { setOpen(false); onDone?.() }
  return <><button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-sm"><GraduationCap size={18} />{t('Show me how', 'Me montrer comment')}</button><Modal open={open} onClose={close} lang={lang} title={t('Two-factor authentication', 'La double authentification')} wide><Lessons course="account" onDone={close} /></Modal></>
}
