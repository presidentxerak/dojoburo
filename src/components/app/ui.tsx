'use client'
import { AnimatePresence, animate, m, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Lang } from '@/lib/i18n'

/* ---------------------------------------------------------------- toasts */
type Tone = 'ok' | 'risk'
const ToastCtx = createContext<(text: string, tone?: Tone) => void>(() => {})
export const useToast = () => use(ToastCtx)
export function Toaster({ children }: { children: ReactNode }) {
  const [list, setList] = useState<{ id: number; text: string; tone: Tone }[]>([])
  const n = useRef(0)
  const push = useCallback((text: string, tone: Tone = 'ok') => {
    const id = ++n.current
    setList((l) => [...l.slice(-2), { id, text, tone }])
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), tone === 'risk' ? 7000 : 3600)
  }, [])
  return (
    <ToastCtx value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4 lg:bottom-6" role="status" aria-live="polite">
        <AnimatePresence>
          {list.map((x) => <m.p key={x.id} layout initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} className={`pointer-events-auto max-w-md rounded-3xl px-5 py-3 font-semibold text-white shadow-pop ${x.tone === 'risk' ? 'bg-risk' : 'bg-ink'}`}>{x.text}</m.p>)}
        </AnimatePresence>
      </div>
    </ToastCtx>
  )
}

/* --------------------------------------------------------------- switches */
export function Switch({ on, onChange, label, tone = 'brand', disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; tone?: 'brand' | 'risk'; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={`flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 transition-colors duration-300 disabled:opacity-45 ${on ? (tone === 'risk' ? 'justify-end bg-risk' : 'justify-end bg-brand') : 'justify-start bg-[#d6d1e6]'}`}>
      <m.span layout transition={{ type: 'spring', stiffness: 600, damping: 34 }} className="size-6 rounded-full bg-white shadow-[0_2px_8px_rgb(41_22_98/.3)]" />
    </button>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label, className = '' }: { value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string; className?: string }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className={`inline-flex rounded-full bg-sunken p-1 ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)} className={`relative isolate min-h-9 flex-1 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition-colors disabled:opacity-40 ${value === o.value ? 'text-ink' : 'text-soft hover:text-ink'}`}>
          {value === o.value && <m.span layoutId={id} transition={{ type: 'spring', stiffness: 480, damping: 36 }} className="absolute inset-0 -z-10 rounded-full bg-white shadow-[0_3px_12px_rgb(41_22_98/.16)]" />}{o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------------------------------------------------------------- dialog */
/** The native dialog keeps the focus inside and closes with Escape. A sheet on
 *  phones, a card on larger screens. */
export function Modal({ open, onClose, title, children, lang, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; lang: Lang; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) { d.showModal(); document.documentElement.style.overflow = 'hidden' }
    return () => { document.documentElement.style.overflow = '' }
  }, [open])
  return (
    <AnimatePresence onExitComplete={() => ref.current?.close()}>
      {open && (
        <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }} className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent backdrop:bg-ink/30 backdrop:backdrop-blur-[3px]">
          <div className="pointer-events-none flex h-full items-end justify-center sm:items-center sm:p-6">
            <m.div initial={{ y: 60, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className={`pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[32px] bg-white shadow-pop sm:rounded-[32px] ${wide ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`}>
              <header className="flex items-start justify-between gap-4 px-6 pb-3 pt-6 sm:px-8"><h2 id={id} className="text-2xl sm:text-3xl">{title}</h2><button type="button" onClick={onClose} aria-label={lang === 'fr' ? 'Fermer' : 'Close'} className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken transition-transform active:scale-90"><X size={20} /></button></header>
              <div className="overflow-y-auto overscroll-contain px-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-8">{children}</div>
            </m.div>
          </div>
        </dialog>
      )}
    </AnimatePresence>
  )
}

/* --------------------------------------------------------------- figures */
/** Counts towards the new value. The final figure is always the one displayed. */
export function Count({ value, format }: { value: number; format: (n: number) => string }) {
  const still = useReducedMotion()
  const mv = useMotionValue(value)
  const text = useTransform(mv, (v) => format(Number.isInteger(value) ? Math.round(v) : v))
  useEffect(() => { if (still) { mv.set(value); return } const c = animate(mv, value, { duration: 0.7, ease: 'easeOut' }); return () => c.stop() }, [value, mv, still])
  return <><m.span aria-hidden="true">{text}</m.span><span className="sr-only">{format(value)}</span></>
}

export const scoreTone = (n: number | null) => (n === null ? '#a49cbb' : n >= 85 ? '#0b9a68' : n >= 60 ? '#d97706' : '#e11d48')
export function Ring({ score, size = 120, label }: { score: number | null; size?: number; label: string }) {
  const r = 44, c = 2 * Math.PI * r
  const color = scoreTone(score)
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${score ?? '?'} / 100`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90"><circle cx="50" cy="50" r={r} fill="none" stroke="#ece9f7" strokeWidth="9" />
        {score !== null && <m.circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c, stroke: color }} animate={{ strokeDashoffset: c * (1 - score / 100), stroke: color }} transition={{ type: 'spring', stiffness: 60, damping: 16 }} />}
      </svg>
      <span className="num relative" style={{ fontSize: size * 0.3, lineHeight: 1 }}>{score === null ? '?' : <Count value={score} format={(n) => String(Math.round(n))} />}</span>
    </div>
  )
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center px-6 py-12 text-center">{icon}<h2 className="mt-4 text-2xl font-bold tracking-tight">{title}</h2><div className="mt-2 max-w-md text-soft">{children}</div></div>
}
export function Field({ label, hint, children, id }: { label: string; hint?: string; children: ReactNode; id: string }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}{hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-faint">{hint}</p>}</div>
}
