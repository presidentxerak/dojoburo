'use client'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { smooth, ticks, type Pt } from '@/lib/curve'
import { locale, tr, type Lang } from '@/lib/i18n'
import type { Point, Range } from '@/lib/workspace/types'
import { int, usd } from './format'

type Key = 'requests' | 'stopped' | 'cost_usd'
const TOP = 14, BOTTOM = 30, RIGHT = 14, CARD = 196

/** The curve draws itself, then follows the finger: the moment pointed at stays bright, what comes after fades. */
export default function TrafficChart({ data, range, lang, metric, hide, picked, onPick }: { data: Point[]; range: Range; lang: Lang; metric: 'traffic' | 'cost'; hide: string[]; picked: string | null; onPick: (bucket: string) => void }) {
  const t = tr(lang)
  const id = useId().replace(/[^\w-]/g, '')
  const still = useReducedMotion()
  const box = useRef<HTMLDivElement>(null)
  const [[w, h], setSize] = useState<[number, number]>([0, 0])
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setSize([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]))
    if (box.current) o.observe(box.current)
    return () => o.disconnect()
  }, [])

  const all: [Key, string, string][] = metric === 'traffic' ? [['requests', t('Requests', 'Requêtes'), '#7c3aed'], ['stopped', t('Stopped', 'Arrêtées'), '#e11d48']] : [['cost_usd', t('Cost', 'Coût'), '#d97706']]
  const shown = all.filter(([k]) => !hide.includes(k))
  const format = metric === 'traffic' ? int(lang) : usd(lang)
  const steps = ticks(Math.max(0, ...data.flatMap((p) => shown.map(([k]) => p[k]))), metric === 'traffic')
  const top = steps[steps.length - 1], left = metric === 'cost' ? 62 : 44, floor = h - BOTTOM, last = data.length - 1
  const x = (i: number) => left + (last > 0 ? (i / last) * (w - left - RIGHT) : 0)
  const y = (v: number) => floor - (v / top) * (floor - TOP)
  const i = at === null ? null : Math.min(at, last)
  const point = i === null ? null : data[i]
  const spot = data.findIndex((p) => p.bucket === picked)
  const label = (iso: string) => new Date(iso).toLocaleString(locale(lang), range === 168 ? { weekday: 'short' } : { hour: '2-digit', minute: '2-digit' })
  const moment = (iso: string) => new Date(iso).toLocaleString(locale(lang), { weekday: 'short', hour: '2-digit', minute: '2-digit' })
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((w - left) / 92))))
  const soft = still ? { duration: 0 } : { type: 'spring' as const, stiffness: 420, damping: 38, mass: 0.7 }
  const morph = still ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const }

  const follow = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left - left) / Math.max(1, w - left - RIGHT)) * last)))) }
  const keys = (e: KeyboardEvent) => {
    const now = i ?? (spot >= 0 ? spot : last)
    const to = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: last }[e.key]
    if (to !== undefined) { e.preventDefault(); setAt(Math.max(0, Math.min(last, to))) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(data[now].bucket) } else if (e.key === 'Escape') setAt(null)
  }
  if (last < 0) return <div ref={box} className="h-full" />
  const told = data[i ?? (spot >= 0 ? spot : last)]
  return (
    <div ref={box} role="slider" tabIndex={0} aria-label={metric === 'traffic' ? t('Requests over time', 'Requêtes dans le temps') : t('Cost over time', 'Coût dans le temps')} aria-valuemin={0} aria-valuemax={last} aria-valuenow={i ?? (spot >= 0 ? spot : last)}
      aria-valuetext={`${moment(told.bucket)}: ${all.map(([k, name]) => `${format(told[k])} ${name}`).join(', ')}`}
      onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={keys} onClick={() => { if (i !== null) onPick(data[i].bucket) }} className="relative h-full cursor-pointer touch-pan-y select-none">
      {w > 0 && <svg width={w} height={h} className="block overflow-visible" aria-hidden="true">
        <defs>
          {all.map(([k, , c]) => <linearGradient key={k} id={`${id}${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity={0.34} /><stop offset="0.55" stopColor={c} stopOpacity={0.1} /><stop offset="1" stopColor={c} stopOpacity={0} /></linearGradient>)}
          <clipPath id={`${id}in`}><m.rect key={`${metric}${range}`} x="0" y="-20" height={h + 40} initial={{ width: still ? w + 20 : left }} animate={{ width: w + 20 }} transition={still ? { duration: 0 } : { duration: 1.15, ease: [0.22, 1, 0.36, 1] }} /></clipPath>
          <clipPath id={`${id}lit`}><m.rect x="0" y="-20" height={h + 40} initial={false} animate={{ width: i === null ? w + 20 : x(i) }} transition={soft} /></clipPath>
        </defs>
        {steps.map((v) => <g key={v}><line x1={left} x2={w - RIGHT} y1={y(v)} y2={y(v)} stroke="#e6e1f3" strokeDasharray={v ? '2 7' : undefined} strokeLinecap="round" /><text x={left - 12} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#6a6380">{format(v)}</text></g>)}
        {data.map((p, n) => ((last - n) % every === 0 && x(n) > left + 12 ? <text key={p.bucket} x={x(n)} y={h - 6} textAnchor={n === last ? 'end' : 'middle'} fontSize="12" fill={n === i ? '#1a1330' : '#6a6380'} fontWeight={n === i ? 700 : 400} dx={n === last ? RIGHT - 2 : 0}>{label(p.bucket)}</text> : null))}
        {spot >= 0 && <m.g initial={false} animate={{ x: x(spot) }} transition={soft}><line y1={TOP - 6} y2={floor} stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" /><circle cy={TOP - 6} r="5" fill="#7c3aed" /></m.g>}
        <g clipPath={`url(#${id}in)`}>
          {all.map(([k, , c]) => {
            const pts = data.map((p, n): Pt => [x(n), y(Math.min(top, p[k]))]), d = smooth(pts), area = `${d} L${x(last).toFixed(1)} ${floor.toFixed(1)} L${x(0).toFixed(1)} ${floor.toFixed(1)} Z`, on = !hide.includes(k)
            return (
              <m.g key={`${k}${data.length}`} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={morph}>
                <m.path initial={false} animate={{ d }} transition={morph} fill="none" stroke={c} strokeOpacity={0.24} strokeWidth="3" strokeLinecap="round" />
                <g clipPath={`url(#${id}lit)`}>
                  <m.path initial={false} animate={{ d: area }} transition={morph} fill={`url(#${id}${k})`} />
                  <m.path initial={false} animate={{ d }} transition={morph} fill="none" stroke={c} strokeOpacity={0.13} strokeWidth="11" strokeLinecap="round" />
                  <m.path initial={false} animate={{ d }} transition={morph} fill="none" stroke={c} strokeWidth="3.25" strokeLinecap="round" />
                </g>
                {i === null && on && <><circle cx={x(last)} cy={y(data[last][k])} r="5" fill={c} className="origin-center [transform-box:fill-box] motion-safe:animate-ping" opacity="0.45" /><circle cx={x(last)} cy={y(data[last][k])} r="5" fill={c} stroke="#fff" strokeWidth="2.5" /></>}
              </m.g>
            )
          })}
        </g>
        <AnimatePresence>
          {i !== null && <m.g key="cursor" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <m.line initial={false} animate={{ x1: x(i), x2: x(i) }} transition={soft} y1={TOP - 8} y2={floor} stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" />
            {shown.map(([k, , c]) => <g key={k}><m.circle initial={false} animate={{ cx: x(i), cy: y(data[i][k]) }} transition={soft} r="13" fill={c} opacity="0.16" /><m.circle initial={false} animate={{ cx: x(i), cy: y(data[i][k]) }} transition={soft} r="6.5" fill={c} stroke="#fff" strokeWidth="3" /></g>)}
          </m.g>}
        </AnimatePresence>
      </svg>}
      <AnimatePresence>
        {point && i !== null && w > 0 && <m.div key="card" aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-10" initial={{ opacity: 0, scale: 0.92, x: x(i) > w / 2 ? x(i) - CARD - 18 : x(i) + 18, y: 6 }} animate={{ opacity: 1, scale: 1, x: x(i) > w / 2 ? x(i) - CARD - 18 : x(i) + 18, y: 6 }} exit={{ opacity: 0, scale: 0.94 }} transition={soft} style={{ width: CARD }}>
          <div className="rounded-3xl bg-white/95 px-4 py-3 text-sm shadow-pop backdrop-blur-md"><p className="font-semibold text-soft first-letter:uppercase">{moment(point.bucket)}</p>
            {shown.map(([k, name, c]) => <p key={k} className="mt-1.5 flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: c }} />{name}<b className="num ml-auto text-base">{format(point[k])}</b></p>)}
            {metric === 'traffic' && point.requests > 0 && <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-brand-soft"><m.span className="block h-full rounded-full bg-[#e11d48]" initial={false} animate={{ width: `${Math.min(100, (point.stopped / point.requests) * 100)}%` }} transition={soft} /></span>}
            {metric === 'traffic' && point.requests > 0 && <p className="mt-1 text-soft"><b className="num">{(point.stopped / point.requests).toLocaleString(locale(lang), { style: 'percent', maximumFractionDigits: 1 })}</b> {t('stopped', 'arrêtées')}</p>}
          </div>
        </m.div>}
      </AnimatePresence>
    </div>
  )
}
