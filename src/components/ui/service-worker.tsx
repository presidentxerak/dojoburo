'use client'
import { useEffect } from 'react'

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    const go = () => { navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => { /* private window, or storage refused */ }) }
    if (document.readyState === 'complete') go()
    else { window.addEventListener('load', go, { once: true }); return () => window.removeEventListener('load', go) }
  }, [])
  return null
}
