'use client'
import { RefreshCw } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import '@/lib/install'
import type { Lang } from '@/lib/i18n'

const MIN = 60_000
/**
 * Demandé : « à chaque mise à jour, il faut que la PWA se mette à jour aussi automatiquement ».
 * An open app asks for a new version when it comes back to the screen, when the
 * network returns, and every half hour. The new one takes over by itself: in the
 * background, on the next page, or after a quiet minute. Never while something is
 * being typed, a window is open, or a key is on the screen: then a button waits.
 */
export function ServiceWorker({ lang }: { lang: Lang }) {
  const [ready, setReady] = useState(false)
  const path = usePathname()
  const typed = useRef(false), fresh = useRef(false), from = useRef(path)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    let reg: ServiceWorkerRegistration | undefined, asked = Date.now(), moved = Date.now(), had = !!sw.controller
    const busy = () => typed.current || !!document.querySelector('dialog[open], [data-hold]')
    const swap = () => { if (fresh.current && !busy()) { fresh.current = false; location.reload() } }
    const look = () => { if (reg && Date.now() - asked > MIN && navigator.onLine) { asked = Date.now(); reg.update().catch(() => { /* next time */ }) } }
    const go = () => { sw.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then((r) => { reg = r }, () => { /* private window, or storage refused */ }) }
    // The first worker of a new visitor is not an update.
    const taken = () => { if (!had) { had = true; return } fresh.current = true; setReady(true); if (document.hidden) swap() }
    const seen = () => { if (document.hidden) swap(); else look() }
    const alive = () => { moved = Date.now() }
    const type = () => { typed.current = true; alive() }
    const clock = setInterval(() => { if (Date.now() - asked > 30 * MIN) look(); if (Date.now() - moved > MIN) swap() }, 15_000)
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true })
    sw.addEventListener('controllerchange', taken); document.addEventListener('visibilitychange', seen); window.addEventListener('online', look)
    document.addEventListener('input', type, true); for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) window.addEventListener(e, alive, { passive: true })
    return () => {
      clearInterval(clock); window.removeEventListener('load', go); sw.removeEventListener('controllerchange', taken); document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', look)
      document.removeEventListener('input', type, true); for (const e of ['pointerdown', 'keydown', 'wheel', 'touchmove']) window.removeEventListener(e, alive)
    }
  }, [])
  // What was typed belonged to the page just left.
  useEffect(() => { if (from.current === path) return; from.current = path; typed.current = false; if (fresh.current && !document.querySelector('dialog[open], [data-hold]')) { fresh.current = false; location.reload() } }, [path])

  if (!ready) return null
  return <div role="status" className="fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[95] mx-auto flex w-fit items-center gap-3 rounded-full bg-ink py-1.5 pl-5 pr-1.5 font-semibold text-white shadow-pop">{lang === 'fr' ? 'Nouvelle version' : 'New version'}<button type="button" onClick={() => location.reload()} className="btn btn-primary btn-sm"><RefreshCw size={16} />{lang === 'fr' ? 'Mettre à jour' : 'Update'}</button></div>
}
