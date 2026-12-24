'use client'
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Lang } from '@/lib/i18n'
import type { DemoStore } from '@/lib/workspace/demo'
import { WorkspaceProvider } from './context'
import { Shell } from './shell'
import { Splash } from './splash'
import { Toaster } from './ui'

export function DemoApp({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [store, setStore] = useState<DemoStore | null>(null)
  useEffect(() => {
    let dead = false
    void Promise.all([import('@/lib/workspace/demo'), import('@/generated/packs.json')]).then(([{ DemoStore: Store }, packs]) => { if (!dead) setStore(new Store(packs.default as never, lang === 'fr')) })
    return () => { dead = true }
  }, [lang])
  return <Toaster>{store ? <Running store={store} lang={lang}>{children}</Running> : <Splash lang={lang} title={lang === 'fr' ? 'La démo de Dojoburo' : 'The Dojoburo demo'} />}</Toaster>
}
function Running({ store, lang, children }: { store: DemoStore; lang: Lang; children: ReactNode }) {
  const snap = useSyncExternalStore(store.subscribe, store.get, store.get)
  return <WorkspaceProvider value={{ snap, actions: store.actions, mode: 'demo', lang, online: true, reload: () => {} }}><Shell>{children}</Shell></WorkspaceProvider>
}
