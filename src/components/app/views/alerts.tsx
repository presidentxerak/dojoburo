'use client'
import Link from 'next/link'
import { AnimatePresence, m } from 'framer-motion'
import { Check, Eye, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { ACTION, CATEGORY, SEVERITY } from '@/content/labels'
import type { Alert } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Title } from '../shell'
import { Empty, Segmented } from '../ui'

export function Alerts() {
  const w = useWorkspace()
  const { snap, t, b, lang } = w
  const now = useNow()
  const [tab, setTab] = useState<Alert['status']>('open')
  const n = (s: Alert['status']) => snap.alerts.filter((a) => a.status === s).length
  const weight = { critical: 3, high: 2, medium: 1, low: 0 }
  const list = snap.alerts.filter((a) => a.status === tab).sort((x, y) => weight[y.severity] - weight[x.severity] || y.last_seen_at.localeCompare(x.last_seen_at))
  const set = (a: Alert, s: Alert['status'], msg: string) => w.run(w.actions.setAlert(a.id, s), msg)
  return (
    <>
      <Title lead={t('A burst is one alert with a counter. The most serious ones come first.', 'Une rafale est une seule alerte avec un compteur. Les plus graves viennent en premier.')}>{t('Alerts', 'Alertes')}</Title>
      <Segmented className="mb-5" label={t('Status', 'État')} value={tab} onChange={setTab} options={[{ value: 'open', label: `${t('To handle', 'À traiter')} (${n('open')})` }, { value: 'acknowledged', label: `${t('Seen', 'Vues')} (${n('acknowledged')})` }, { value: 'resolved', label: `${t('Closed', 'Closes')} (${n('resolved')})` }]} />
      {list.length ? (
        <ul className="space-y-4"><AnimatePresence mode="popLayout" initial={false}>
          {list.map((a) => {
            const agent = snap.agents.find((x) => x.id === a.agent_id)
            return (
              <m.li key={a.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60 }}>
                <article className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                  <Sprite id={CATEGORY[a.category].crew} size={56} live={false} className="hidden sm:inline-block" />
                  <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2"><span className={`chip ${SEVERITY[a.severity].chip}`}>{b(SEVERITY[a.severity].name)}</span><span className={`chip ${ACTION[a.action].chip}`}>{b(ACTION[a.action].done)}</span>{a.occurrences > 1 && <span className="chip num">× {a.occurrences}</span>}<time dateTime={a.last_seen_at} className="text-sm text-faint">{ago(a.last_seen_at, lang, now)}</time></p>
                    <h2 className="mt-2 text-xl font-bold leading-tight tracking-tight">{b(a.title)}</h2><p className="code mt-1 line-clamp-2 break-words text-soft">{a.detail}</p>
                    <p className="mt-1 text-sm text-faint">{agent && <Link href={w.to(`agents/${agent.slug}`)} className="link">{agent.name}</Link>} · {a.rule_id}{a.run_id && ` · ${a.run_id}`}</p></div>
                  {w.canWrite && <div className="flex gap-2 sm:flex-col">{tab !== 'resolved' ? <>{tab === 'open' && <button type="button" className="btn btn-quiet btn-sm flex-1" onClick={() => set(a, 'acknowledged', t('Marked as seen.', 'Marquée comme vue.'))}><Eye size={16} />{t('Seen', 'Vue')}</button>}<button type="button" className="btn btn-primary btn-sm flex-1" onClick={() => set(a, 'resolved', t('Closed.', 'Close.'))}><Check size={16} />{t('Close', 'Clore')}</button></> : <button type="button" className="btn btn-quiet btn-sm" onClick={() => set(a, 'open', t('Reopened.', 'Rouverte.'))}><RotateCcw size={16} />{t('Reopen', 'Rouvrir')}</button>}</div>}
                </article>
              </m.li>
            )
          })}
        </AnimatePresence></ul>
      ) : <Empty icon={<Sprite id="rin" size={92} />} title={tab === 'open' ? t('The gate is quiet', 'La porte est calme') : t('Nothing here', 'Rien ici')}><p>{tab === 'open' ? t('No alert is waiting for you.', 'Aucune alerte ne vous attend.') : t('No alert has this status.', 'Aucune alerte n\'a cet état.')}</p></Empty>}
    </>
  )
}
