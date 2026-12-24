'use client'
import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { Overview } from './views/overview'

const wait = () => <div className="space-y-5" aria-hidden="true"><div className="skeleton h-14 max-w-sm" /><div className="skeleton h-72 !rounded-[28px]" /></div>
const VIEWS = {
  agents: dynamic(() => import('./views/agents').then((m) => m.Agents), { loading: wait }), agent: dynamic(() => import('./views/agents').then((m) => m.AgentDetail), { loading: wait }),
  dojo: dynamic(() => import('./views/dojo').then((m) => m.Dojo), { loading: wait }), guard: dynamic(() => import('./views/guard').then((m) => m.Guard), { loading: wait }),
  activity: dynamic(() => import('./views/activity').then((m) => m.ActivityView), { loading: wait }), alerts: dynamic(() => import('./views/alerts').then((m) => m.Alerts), { loading: wait }), settings: dynamic(() => import('./views/settings').then((m) => m.SettingsView), { loading: wait }),
}
export const VIEW_NAMES = ['agents', 'dojo', 'guard', 'activity', 'alerts', 'settings']

export function View({ path }: { path: string[] }) {
  const [name, slug] = path
  if (name === 'agents' && slug) return <VIEWS.agent slug={slug} key={slug} />
  if (name === 'dojo') return <Suspense fallback={wait()}><VIEWS.dojo /></Suspense>
  if (name && name in VIEWS) { const V = VIEWS[name as 'agents']; return <V /> }
  return <Overview />
}
