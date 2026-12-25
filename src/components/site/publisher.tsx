'use client'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { tr, type Lang } from '@/lib/i18n'
import type { Publisher } from '@/lib/legal'

/** The dots are only dots: the page does not hold the details before the click. */
export function PublisherCard({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const [data, setData] = useState<Publisher | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rows: [keyof Publisher, string][] = [['name', t('Name', 'Nom')], ['director', t('Publication director', 'Directeur de la publication')], ['address', t('Address', 'Adresse')], ['phone', t('Phone', 'Téléphone')], ['email', 'E-mail'], ['siret', 'SIRET'], ['vat', t('VAT number', 'N° de TVA')]]
  const show = async () => {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/legal', { method: 'POST', headers: { 'x-reveal': '1' }, cache: 'no-store' })
      if (r.ok) setData((await r.json()) as Publisher)
      else setError(r.status === 429 ? t('Too many requests. Try again in an hour.', 'Trop de demandes. Réessayez dans une heure.') : r.status === 503 ? t('These details are being completed.', 'Ces informations sont en cours de saisie.') : t('They could not be shown. Reload the page.', 'Affichage impossible. Rechargez la page.'))
    } catch { setError(t('No connection. Try again.', 'Pas de connexion. Réessayez.')) }
    setBusy(false)
  }
  const value = (k: keyof Publisher, v: string) => (k === 'phone' ? <a className="link" href={`tel:${v.replace(/[^+\d]/g, '')}`}>{v}</a> : k === 'email' ? <a className="link break-all" href={`mailto:${v}`}>{v}</a> : v)
  return (
    <div data-nosnippet="">
      <dl aria-live="polite" className="space-y-3 rounded-3xl bg-canvas p-5">{rows.filter(([k]) => !data || data[k]).map(([k, label]) => (
        <div key={k} className="flex flex-col gap-x-4 sm:flex-row"><dt className="w-44 shrink-0 text-faint">{label}</dt><dd className="min-w-0 break-words font-semibold text-ink">{data ? value(k, data[k]) : <><span aria-hidden="true" className="tracking-widest text-faint">••••••••••</span><span className="sr-only">{t('hidden', 'masqué')}</span></>}</dd></div>))}</dl>
      {error && <p role="alert" className="mt-3 font-semibold text-risk">{error}</p>}
      <button type="button" disabled={busy} className="btn btn-quiet mt-4" onClick={(e) => { if (data) setData(null); else if (e.isTrusted) void show() }}>{data ? <EyeOff size={18} /> : <Eye size={18} />}{data ? t('Hide', 'Masquer') : t('Show the details', 'Afficher les informations')}</button>
    </div>
  )
}
