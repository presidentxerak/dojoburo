'use client'
import dynamic from 'next/dynamic'
import { GraduationCap, X } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { useWorkspace } from './context'
import { Modal } from './ui'

export type Course = 'agents' | 'dojo' | 'guard'
/** The lessons use the real engine: it is only downloaded when one is opened. */
const Lessons = dynamic(() => import('./lessons'), { ssr: false, loading: () => <div className="skeleton h-96 rounded-3xl" /> })

const listeners = new Set<() => void>()
const memory = new Set<string>()
const name = (c: Course) => `dojo-tutorial-${c}`
const seen = (c: Course) => { if (memory.has(c)) return true; try { return localStorage.getItem(name(c)) === '1' } catch { return false } }
const mark = (c: Course) => { memory.add(c); try { localStorage.setItem(name(c), '1') } catch { /* private browsing: remembered for this visit */ } for (const l of listeners) l() }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

/** Offered in full on the first visit, then a single button in the same place. */
export function Tutorial({ course, onDone }: { course: Course; onDone?: () => void }) {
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
