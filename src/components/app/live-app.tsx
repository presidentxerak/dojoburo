'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { signOut } from '@/app/actions/account'
import * as api from '@/app/actions/workspace'
import { browserClient } from '@/lib/supabase/browser'
import type { Lang } from '@/lib/i18n'
import type { Actions, Snapshot, Trace } from '@/lib/workspace/types'
import { WorkspaceProvider } from './context'
import { Shell } from './shell'
import { Toaster } from './ui'

/**
 * Traces are added as they arrive; everything else asks for a fresh copy, at
 * most once every second and a half. If the live channel is refused or drops,
 * the page keeps itself up to date by asking.
 */
export function LiveApp({ initial, lang, children }: { initial: Snapshot; lang: Lang; children: ReactNode }) {
  const [snap, setSnap] = useState(initial)
  const [online, setOnline] = useState(true)
  const live = useRef(false)
  const range = useRef(initial.range)
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ws = initial.workspace.id

  const sync = useCallback(async () => {
    try {
      const r = await api.refresh(range.current)
      if (r.ok) { setSnap(r.data); setOnline(true) } else if (r.error === 'not_authenticated') location.reload()
    } catch { setOnline(false) }
  }, [])
  const soon = useCallback((ms = 1500) => { if (!pending.current) pending.current = setTimeout(() => { pending.current = null; void sync() }, ms) }, [sync])

  useEffect(() => {
    const db = browserClient()
    const filter = `workspace_id=eq.${ws}`
    const channel = db.channel(`ws:${ws}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'agent_runs', filter }, ({ new: row }) => {
        const t = { ...(row as Trace), cost_usd: Number((row as Trace).cost_usd) }
        setSnap((s) => (s.traces.some((x) => x.id === t.id) ? s : { ...s, traces: [t, ...s.traces].slice(0, 200) }))
        soon(4000)
      })
    for (const table of ['alerts', 'agents', 'workspace_threat_rules', 'redteam_runs', 'learned_signatures']) channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => soon())
    channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'workspaces', filter: `id=eq.${ws}` }, () => soon(200))
    channel.subscribe((status) => { live.current = status === 'SUBSCRIBED' })
    let beat = 0
    const timer = setInterval(() => { beat++; if (document.visibilityState === 'visible' && (!live.current || beat % 8 === 0)) void sync() }, 7000)
    const wake = () => { if (document.visibilityState === 'visible') soon(100) }
    const off = () => setOnline(false)
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('offline', off)
    return () => { clearInterval(timer); if (pending.current) clearTimeout(pending.current); pending.current = null; document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); removeEventListener('offline', off); void db.removeChannel(channel) }
  }, [ws, soon, sync])

  const actions = useMemo<Actions>(() => {
    const then = <A extends unknown[], R extends { ok: boolean }>(f: (...a: A) => Promise<R>) => async (...a: A) => { const r = await f(...a); if (r.ok) await sync(); return r }
    return {
      saveAgent: then(api.saveAgent), deleteAgent: then(api.deleteAgent), setAgentStatus: then(api.setAgentStatus), setKillSwitch: then(api.setKillSwitch), setPack: then(api.setPack),
      runDojo: then(api.runDojo), teach: then(api.teach), setMemory: then(api.setMemory),
      // The list answers at once; the server confirms, or the old state comes back.
      setAlert: async (id, status) => { setSnap((s) => ({ ...s, alerts: s.alerts.map((a) => (a.id === id ? { ...a, status } : a)) })); const r = await api.setAlert(id, status); if (!r.ok) await sync(); return r },
      setRange: async (r) => { range.current = r; const s = await api.getSeries(r); if (s.ok) { setSnap((x) => ({ ...x, range: r, series: s.data })); return { ok: true, data: undefined } } return s },
    }
  }, [sync])

  return (
    <Toaster>
      <WorkspaceProvider value={{ snap, actions, mode: 'live', lang, online, reload: () => void sync() }}>
        <Shell onSwitch={async (id) => { const r = await api.switchWorkspace(id); if (r.ok) location.reload() }} onSignOut={() => void signOut(lang)}>{children}</Shell>
      </WorkspaceProvider>
    </Toaster>
  )
}
