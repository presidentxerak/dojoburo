'use client'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { locale, tr, type Lang } from '@/lib/i18n'
import type { Point, Range } from '@/lib/workspace/types'
import { int, usd } from './format'

export default function TrafficChart({ data, range, lang, metric, hide, picked, onPick }: { data: Point[]; range: Range; lang: Lang; metric: 'traffic' | 'cost'; hide: string[]; picked: string | null; onPick: (bucket: string) => void }) {
  const t = tr(lang)
  const tick = (v: string) => new Date(v).toLocaleString(locale(lang), range === 168 ? { weekday: 'short' } : { hour: '2-digit', minute: '2-digit' })
  const every = metric === 'traffic' ? [['requests', t('Requests', 'Requêtes'), '#7c3aed'], ['stopped', t('Stopped', 'Arrêtées'), '#e11d48']] as const : [['cost_usd', t('Cost', 'Coût'), '#d97706']] as const
  const series = every.filter(([k]) => !hide.includes(k))
  const f = metric === 'traffic' ? int(lang) : usd(lang)
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} accessibilityLayer onClick={(e) => { if (e.activeLabel) onPick(String(e.activeLabel)) }} style={{ cursor: 'pointer' }}>
        <defs>{series.map(([k, , c]) => <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity={0.3} /><stop offset="1" stopColor={c} stopOpacity={0} /></linearGradient>)}</defs>
        <CartesianGrid vertical={false} stroke="#edeaf6" />
        <XAxis dataKey="bucket" tickFormatter={tick} tickLine={false} axisLine={false} minTickGap={44} tick={{ fill: '#6a6380', fontSize: 12 }} dy={6} />
        <YAxis width={metric === 'cost' ? 58 : 40} tickLine={false} axisLine={false} tickFormatter={f} tick={{ fill: '#6a6380', fontSize: 12 }} allowDecimals={metric === 'cost'} />
        <Tooltip cursor={{ stroke: '#c4b5fd', strokeWidth: 2 }} content={({ active, payload, label }) => active && payload?.length ? (
          <div className="glass rounded-2xl px-4 py-3 text-sm"><p className="font-semibold text-soft">{new Date(String(label)).toLocaleString(locale(lang), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</p>{payload.map((p) => <p key={String(p.dataKey)} className="mt-1 flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: p.color }} />{p.name}<b className="num ml-auto pl-4">{f(Number(p.value))}</b></p>)}</div>
        ) : null} />
        {picked && <ReferenceLine x={picked} stroke="#7c3aed" strokeWidth={3} strokeLinecap="round" />}
        {series.map(([k, name, c]) => <Area key={k} type="monotone" dataKey={k} name={name} stroke={c} strokeWidth={3} fill={`url(#g-${k})`} strokeLinecap="round" animationDuration={700} activeDot={{ r: 6, strokeWidth: 3, stroke: '#fff' }} dot={false} />)}
      </AreaChart>
    </ResponsiveContainer>
  )
}
