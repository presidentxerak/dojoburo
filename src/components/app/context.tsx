'use client'
import { createContext, use, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { href, pick, tr, type Bi, type Lang } from '@/lib/i18n'
import type { Actions, Result, Snapshot } from '@/lib/workspace/types'
import { ERRORS } from './errors'
import { useToast } from './ui'

export interface Workspace { snap: Snapshot; actions: Actions; mode: 'demo' | 'live'; lang: Lang; online: boolean; reload: () => void }
const Ctx = createContext<Workspace | null>(null)
export const WorkspaceProvider = ({ value, children }: { value: Workspace; children: ReactNode }) => <Ctx value={value}>{children}</Ctx>

export function useWorkspace() {
  const w = use(Ctx)
  if (!w) throw new Error('useWorkspace outside of its provider')
  const router = useRouter()
  const toast = useToast()
  const base = w.mode === 'demo' ? '/demo' : '/dashboard'
  const t = tr(w.lang)
  const rank = { viewer: 0, member: 1, admin: 2, owner: 3 }[w.snap.role]
  return {
    ...w, t, b: (x: Bi | null | undefined) => pick(w.lang, x),
    to: (view: string) => href(w.lang, view ? `${base}/${view}` : base),
    go: (view: string) => router.push(href(w.lang, view ? `${base}/${view}` : base)),
    canWrite: rank >= 1, canAdmin: rank >= 2, isOwner: rank >= 3,
    toast,
    /** Runs a change and says what happened, in both cases. */
    async run<T>(p: Promise<Result<T>>, ok?: string): Promise<T | null> {
      let r: Result<T>
      try { r = await p } catch { r = { ok: false, error: 'network' } }
      if (!r.ok) { const detail = (r as { detail?: string }).detail; toast(`${pick(w.lang, ERRORS[r.error] ?? ERRORS.failed)}${detail ? ` ${detail}` : ''}`, 'risk'); return null }
      if (ok) toast(ok, 'ok')
      return (r.data ?? true) as T
    },
  }
}
