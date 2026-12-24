'use client'
import { m } from 'framer-motion'
import { tr, type Lang } from '@/lib/i18n'

/** An example, labelled as one: a looping run with and without a ceiling. */
export function CostChart({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const W = 560, H = 260, x = (s: number) => 44 + (s / 40) * (W - 64), y = (c: number) => H - 34 - (c / 4) * (H - 60)
  const path = (pts: [number, number][]) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join(' ')
  const free: [number, number][] = Array.from({ length: 41 }, (_, i) => [i, 0.03 * i + 0.0018 * i * i])
  const cut = free.filter(([, c]) => c <= 0.8)
  return (
    <figure className="card p-5 sm:p-7">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={t('Example: without a ceiling the run costs more than 4 dollars after 40 steps. With a ceiling of 0.80 dollar it stops at step 15.', 'Exemple : sans plafond, l\'exécution coûte plus de 4 dollars après 40 étapes. Avec un plafond de 0,80 dollar, elle s\'arrête à l\'étape 15.')}>
        {[0, 1, 2, 3, 4].map((c) => <g key={c}><line x1={x(0)} x2={x(40)} y1={y(c)} y2={y(c)} stroke="#e7e4f2" /><text x={36} y={y(c) + 4} textAnchor="end" fontSize="14" fill="#6a6380">${c}</text></g>)}
        {[0, 10, 20, 30, 40].map((s) => <text key={s} x={x(s)} y={H - 12} textAnchor="middle" fontSize="14" fill="#6a6380">{s}</text>)}
        <m.path d={path(free)} fill="none" stroke="#c2143c" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" initial={{ opacity: 0.25 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
        <line x1={x(0)} x2={x(40)} y1={y(0.8)} y2={y(0.8)} stroke="#7c3aed" strokeWidth="1.5" strokeDasharray="6 6" />
        <m.path d={path(cut)} fill="none" stroke="#7c3aed" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.6 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
        <circle cx={x(cut.at(-1)![0])} cy={y(cut.at(-1)![1])} r="8" fill="#7c3aed" stroke="#fff" strokeWidth="3" />
        <text x={x(cut.at(-1)![0]) + 14} y={y(0.8) + 24} fontSize="16" fontWeight="700" fill="#5b21b6">{t('stopped at the ceiling', 'coupé au plafond')}</text>
      </svg>
      <figcaption className="mt-2 text-sm text-faint">{t('Example. Cost of a run in dollars, by number of steps, when an agent repeats itself.', 'Exemple. Coût d\'une exécution en dollars, selon le nombre d\'étapes, quand un agent se répète.')}</figcaption>
    </figure>
  )
}
