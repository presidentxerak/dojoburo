'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { acceptInvite, createWorkspace } from '@/app/actions/account'
import { ERRORS } from '@/components/app/errors'
import { href, pick, tr, type Lang } from '@/lib/i18n'
import { takeWish } from '@/lib/wish'

export function WelcomeForm({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setError('')
    try { const r = await createWorkspace(String(new FormData(e.currentTarget).get('name'))); if (r.ok) { location.assign(href(lang, `/dashboard${takeWish()}`)); return } setError(r.error) } catch { setError('network') }
    setBusy(false)
  }
  return <form onSubmit={submit} className="space-y-4"><div><label className="label" htmlFor="ws">{t('Name of the workspace', 'Nom de l\'espace')}</label><input id="ws" name="name" required minLength={2} maxLength={60} autoFocus autoComplete="organization" className="field" /></div>{error && <p role="alert" className="rounded-2xl bg-risk-soft px-4 py-3 font-semibold text-risk">{pick(lang, ERRORS[error] ?? ERRORS.failed)}</p>}<button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? t('One moment…', 'Un instant…') : t('Open the dojo', 'Ouvrir le dojo')}</button></form>
}

/** The token travels after the #: it never reaches a server log. */
export function InviteForm({ lang, signedIn }: { lang: Lang; signedIn: boolean }) {
  const t = tr(lang)
  const router = useRouter()
  const token = useRef('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const fromLink = location.hash.slice(1)
    try { if (fromLink) sessionStorage.setItem('invite', fromLink); token.current = fromLink || sessionStorage.getItem('invite') || '' } catch { token.current = fromLink }
  }, [])
  const accept = async () => {
    if (!signedIn) { router.push(`${href(lang, '/login')}?next=/invite`); return }
    setBusy(true); setError('')
    try { const r = await acceptInvite(token.current); if (r.ok) { try { sessionStorage.removeItem('invite') } catch { /* nothing kept */ } location.assign(href(lang, '/dashboard')); return } setError(r.error) } catch { setError('network') }
    setBusy(false)
  }
  return <div className="space-y-4">{error && <p role="alert" className="rounded-2xl bg-risk-soft px-4 py-3 font-semibold text-risk">{pick(lang, ERRORS[error] ?? ERRORS.failed)}</p>}<button type="button" disabled={busy} onClick={accept} className="btn btn-primary w-full">{signedIn ? t('Join the workspace', 'Rejoindre l\'espace') : t('Sign in to join', 'Se connecter pour rejoindre')}</button>{!signedIn && <p className="text-center text-sm text-faint">{t('Use the address that received the invitation, in this same browser tab.', 'Utilisez l\'adresse qui a reçu l\'invitation, dans ce même onglet.')}</p>}</div>
}
