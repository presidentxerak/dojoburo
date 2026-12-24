'use client'
import { AnimatePresence } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Sprite } from '@/components/ui/sprite'
import type { Trace } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { useNow } from '../format'
import { Title } from '../shell'
import { refused, Step } from '../trace'
import { Empty, Segmented } from '../ui'

export function ActivityView() {
  const w = useWorkspace()
  const { snap, t } = w
  const now = useNow()
  const [who, setWho] = useState('all')
  const [what, setWhat] = useState<'all' | 'refused' | 'observed'>('all')
  const [frozen, setFrozen] = useState<Trace[] | null>(null)
  const source = frozen ?? snap.traces
  const list = useMemo(() => source.filter((x) => (who === 'all' || x.agent_id === who) && (what === 'all' || (what === 'refused' ? refused(x) : x.shadow || x.action === 'alert'))).slice(0, 60), [source, who, what])
  const name = new Map(snap.agents.map((a) => [a.id, a.name]))
  return (
    <>
      <Title lead={t('Every step of every agent, as it happens. Secrets are masked before they are written.', 'Chaque étape de chaque agent, en direct. Les secrets sont masqués avant d\'être écrits.')} action={<button type="button" className="btn btn-quiet" aria-pressed={!!frozen} onClick={() => setFrozen(frozen ? null : snap.traces)}>{frozen ? <Play size={18} /> : <Pause size={18} />}{frozen ? t('Back to live', 'Reprendre le direct') : t('Freeze', 'Figer')}</button>}>{t('Activity', 'Activité')}</Title>
      <div className="mb-5 flex flex-wrap gap-3">
        <Segmented label={t('Filter', 'Filtre')} value={what} onChange={setWhat} options={[{ value: 'all', label: t('Everything', 'Tout') }, { value: 'refused', label: t('Refused', 'Refusé') }, { value: 'observed', label: t('Observed', 'Observé') }]} />
        <label><span className="sr-only">Agent</span><select value={who} onChange={(e) => setWho(e.target.value)} className="min-h-11 rounded-full bg-white px-4 font-semibold shadow-card"><option value="all">{t('All agents', 'Tous les agents')}</option>{snap.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      </div>
      {list.length ? <section className="card p-5 sm:p-8"><ul><AnimatePresence initial={false}>{list.map((x, i) => <Step key={x.id} trace={x} now={now} last={i === list.length - 1} who={name.get(x.agent_id)} />)}</AnimatePresence></ul></section>
        : <Empty icon={<Sprite id="nao" size={92} />} title={t('Nothing to show', 'Rien à montrer')}><p>{snap.traces.length ? t('No step matches this filter.', 'Aucune étape ne correspond à ce filtre.') : t('The steps appear as soon as an agent sends its first request.', 'Les étapes apparaissent dès qu\'un agent envoie sa première requête.')}</p></Empty>}
    </>
  )
}
