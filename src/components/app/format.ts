'use client'
import { useEffect, useState } from 'react'
import { locale, type Lang } from '@/lib/i18n'

export const int = (lang: Lang) => (n: number) => Math.round(n).toLocaleString(locale(lang))
export const usd = (lang: Lang) => (n: number) => n.toLocaleString(locale(lang), { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 0.1 ? 4 : 2 })
export const compact = (lang: Lang) => (n: number) => n.toLocaleString(locale(lang), { notation: 'compact', maximumFractionDigits: 1 })
export function ago(iso: string, lang: Lang, now: number) {
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  if (s > -45) return lang === 'fr' ? 'à l\'instant' : 'just now'
  const f = new Intl.RelativeTimeFormat(locale(lang), { numeric: 'auto', style: 'short' })
  return s > -3600 ? f.format(Math.round(s / 60), 'minute') : s > -86_400 ? f.format(Math.round(s / 3600), 'hour') : f.format(Math.round(s / 86_400), 'day')
}
/** One clock for the whole page: relative times stay true. */
export function useNow(every = 20_000) {
  const [now, set] = useState(() => Date.now())
  useEffect(() => { const id = setInterval(() => set(Date.now()), every); return () => clearInterval(id) }, [every])
  return now
}
