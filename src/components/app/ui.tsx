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
              className={`pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[32px] bg-white text-left shadow-pop sm:rounded-[32px] ${wide ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`}>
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
export function Count({ value, format, from }: { value: number; format: (n: number) => string; from?: number }) {
  const still = useReducedMotion()
  const mv = useMotionValue(from ?? value)
  const text = useTransform(mv, (v) => format(Number.isInteger(value) ? Math.round(v) : v))
  useEffect(() => { if (still) { mv.set(value); return } const c = animate(mv, value, { duration: from === undefined ? 0.7 : 1.2, ease: [0.22, 1, 0.36, 1] }); return () => c.stop() }, [value, mv, still, from])
  return <><m.span aria-hidden="true">{text}</m.span><span className="sr-only">{format(value)}</span></>
}

export const scoreTone = (n: number | null) => (n === null ? '#6a6380' : n >= 85 ? '#0b9a68' : n >= 60 ? '#d97706' : '#e11d48')
/** A dial. It fills when it enters, and opens under the pointer: graduations, thresholds, and what the figure means. */
export function Dial({ value, color, size = 120, label, meaning, suffix = '', marks = [] }: { value: number | null; color: string; size?: number; label: string; meaning: string; suffix?: string; marks?: number[] }) {
  const id = useId().replace(/[^\w-]/g, '')
  const still = useReducedMotion()
  const r = 42, small = size < 80, width = small ? 11 : 9, part = Math.max(0, Math.min(100, value ?? 0)) / 100
  // One spring moves the arc and the bead at its end.
  const turn = useMotionValue(0)
  const cx = useTransform(turn, (v) => 50 + r * Math.sin(v * 2 * Math.PI)), cy = useTransform(turn, (v) => 50 - r * Math.cos(v * 2 * Math.PI))
  useEffect(() => { if (still) { turn.set(part); return } const c = animate(turn, part, { type: 'spring', stiffness: 46, damping: 13, mass: 1.1 }); return () => c.stop() }, [part, still, turn])
  const lively = { type: 'spring' as const, stiffness: 380, damping: 24 }
  return (
    <m.div className="relative grid shrink-0 cursor-default place-items-center" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value ?? '?'}${suffix || ' / 100'}. ${meaning}`} initial="rest" animate="rest" whileHover="open" whileTap="open">
      {value !== null && <m.span aria-hidden="true" className="absolute inset-[12%] rounded-full blur-xl" style={{ background: color }} variants={{ rest: { opacity: 0.1, scale: 0.9 }, open: { opacity: 0.3, scale: 1.12 } }} transition={lively} />}
      <m.svg viewBox="0 0 100 100" className="absolute inset-0 overflow-visible" aria-hidden="true" variants={{ rest: { scale: 1 }, open: { scale: 1.05 } }} transition={lively}>
        <defs><linearGradient id={id} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color} stopOpacity="0.62" /></linearGradient></defs>
        <circle cx="50" cy="50" r={r} fill="#fff" stroke="#ece9f7" strokeWidth={width} />
        {!small && <m.g variants={{ rest: { opacity: 0, scale: 0.94 }, open: { opacity: 1, scale: 1 } }} transition={lively} style={{ transformOrigin: '50px 50px' }}>
          {Array.from({ length: 40 }, (_, n) => <line key={n} x1="50" x2="50" y1={n % 10 ? 14.5 : 13.5} y2="17.5" stroke={n / 40 <= part && value !== null ? color : '#c9c2de'} strokeWidth="1" strokeLinecap="round" transform={`rotate(${n * 9} 50 50)`} />)}
        </m.g>}
        <g transform="rotate(-90 50 50)">
          {value !== null && value > 0 && <m.circle cx="50" cy="50" r={r} fill="none" stroke={`url(#${id})`} strokeLinecap="round" style={{ pathLength: turn }} variants={{ rest: { strokeWidth: width }, open: { strokeWidth: width + 2 } }} transition={lively} />}
        </g>
        {!small && marks.map((k) => <m.circle key={k} cx="50" cy={50 - r} r="1.7" fill={k / 100 < part ? '#fff' : '#8d84a8'} transform={`rotate(${k * 3.6} 50 50)`} variants={{ rest: { opacity: 0 }, open: { opacity: 1 } }} />)}
        {value !== null && value > 0 && !small && <m.circle cx={cx} cy={cy} r="2.4" fill="#fff" />}
      </m.svg>
      <m.span className="num relative" style={{ fontSize: size * (small ? 0.32 : 0.27), lineHeight: 1 }} variants={{ rest: { y: 0 }, open: { y: small ? 0 : -size * 0.055 } }} transition={lively}>{value === null ? '?' : <><Count value={value} from={0} format={(n) => String(Math.round(n))} />{suffix && <span style={{ fontSize: '.6em' }}>{suffix}</span>}</>}</m.span>
      {!small && <m.span aria-hidden="true" className="absolute max-w-[62%] truncate font-bold" style={{ color, fontSize: Math.max(10, size * 0.095), top: '58%' }} variants={{ rest: { opacity: 0, y: 6 }, open: { opacity: 1, y: 0 } }} transition={lively}>{meaning}</m.span>}
    </m.div>
  )
}
/** The robustness score, with the two thresholds that change its colour. */
export function Ring({ score, size, label, lang }: { score: number | null; size?: number; label: string; lang: Lang }) {
  const [en, fr] = score === null ? ['Not tested', 'Non testé'] : score >= 85 ? ['Solid', 'Solide'] : score >= 60 ? ['Partial', 'Partielle'] : ['Fragile', 'Fragile']
  return <Dial value={score} color={scoreTone(score)} size={size} label={label} meaning={lang === 'fr' ? fr : en} marks={[60, 85]} />
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center px-6 py-12 text-center">{icon}<h2 className="mt-4 text-2xl font-bold tracking-tight">{title}</h2><div className="mt-2 max-w-md text-soft">{children}</div></div>
}
export function Field({ label, hint, children, id }: { label: string; hint?: string; children: ReactNode; id: string }) {
  return <div><label className="label" htmlFor={id}>{label}</label>{children}{hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-faint">{hint}</p>}</div>
}
