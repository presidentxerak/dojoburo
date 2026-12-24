'use client'
import { m } from 'framer-motion'
import { ArrowDownLeft, ArrowUpRight, Ban, CirclePause, Eye, Sparkles, TriangleAlert, Wrench, type LucideIcon } from 'lucide-react'
import { ACTION, STAGE } from '@/content/labels'
import type { Trace } from '@/lib/workspace/types'
import { useWorkspace } from './context'
import { ago } from './format'

const KIND: Record<Trace['kind'], LucideIcon> = { input: ArrowDownLeft, tool_call: Wrench, tool_result: Eye, output: ArrowUpRight, llm: Sparkles, error: TriangleAlert }
export const refused = (t: Trace) => !t.shadow && (t.action === 'block' || t.action === 'pause')
const halted = (t: Trace) => t.rule_id === 'KILL-SWITCH' || t.rule_id === 'AGENT-PAUSED'

/** One step, said in one plain sentence: what the agent tried, then what happened. */
export function Step({ trace, now, last = false, who }: { trace: Trace; now: number; last?: boolean; who?: string }) {
  const { b, t, lang } = useWorkspace()
  const stop = refused(trace), off = halted(trace)
  const Icon = off || stop ? (trace.action === 'pause' ? CirclePause : Ban) : KIND[trace.kind]
  return (
    <m.li layout="position" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 32 }} className="relative flex gap-4 pb-5 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute left-[17px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full bg-sunken" />}
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${off ? 'bg-sunken text-soft' : stop ? 'bg-risk-soft text-risk' : trace.shadow || trace.action === 'alert' ? 'bg-warn-soft text-warn' : 'bg-canvas text-soft'}`}><Icon size={17} /></span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2"><b>{who ? `${who} · ` : ''}{b(STAGE[trace.kind])}</b>{trace.tool && <code className="code text-brand-deep">{trace.tool}</code>}<time dateTime={trace.created_at} className="ml-auto text-sm text-faint">{ago(trace.created_at, lang, now)}</time></p>
        <p className="mt-0.5 line-clamp-2 break-words text-soft">{trace.tool && trace.summary.startsWith(trace.tool) ? trace.summary.slice(trace.tool.length).trim() || trace.summary : trace.summary}</p>
        {trace.rule_id && (
          <p className={`mt-1.5 text-sm font-semibold ${off ? 'text-soft' : stop ? 'text-risk' : 'text-warn'}`}>
            {off ? b(trace.reason) : trace.shadow ? `${t('Observed, would have been: ', 'Observé, aurait été : ')}${b(ACTION[trace.action].done).toLowerCase()} · ` : `${b(ACTION[trace.action].done)} · `}{!off && `${b(trace.reason)} (${trace.rule_id})`}
          </p>
        )}
      </div>
    </m.li>
  )
}
