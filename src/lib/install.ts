'use client'

/** The browser offers to install the app once, often before React is ready: the offer is caught as soon as this file loads. */
interface Offer extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let offer: Offer | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer })
  window.addEventListener('appinstalled', () => { offer = null })
}
/** False when there is nothing to accept: the person needs the steps instead. */
export async function acceptOffer(): Promise<boolean> {
  const o = offer
  if (!o) return false
  offer = null // It works once.
  try { await o.prompt(); await o.userChoice; return true } catch { return false }
}

export type Device = 'ios' | 'android' | 'mac-safari' | 'firefox' | 'desktop'
export function deviceOf(ua: string, touch = 0): Device {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  if (/Firefox\//.test(ua)) return 'firefox'
  return /Macintosh/.test(ua) && /Version\/[\d.]+ Safari/.test(ua) ? 'mac-safari' : 'desktop'
}
