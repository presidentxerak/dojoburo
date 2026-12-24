'use client'
import Link from 'next/link'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowRight, MailCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { sendLink, signIn, startOAuth, verifyCode } from '@/app/actions/account'
import { ERRORS } from '@/components/app/errors'
import type { Provider } from '@/lib/env'
import { href, pick, tr, type Lang } from '@/lib/i18n'

const MARKS: Record<Provider, { name: string; mark: ReactNode }> = {
  google: { name: 'Google', mark: <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg> },
  github: { name: 'GitHub', mark: <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg> },
}

export function LoginForm({ lang, next, step, error: first, open, providers = [] }: { lang: Lang; next?: string; step?: string; error?: string; open: boolean; providers?: Provider[] }) {
  const t = tr(lang)
  const [mode, setMode] = useState<'link' | 'password' | 'sent' | 'code'>(step === 'code' ? 'code' : 'link')
  const [email, setEmail] = useState('')
  const [error, setError] = useState(first ?? '')
  const [busy, setBusy] = useState(false)
  const target = href(lang, next?.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setError('')
    try {
      if (mode === 'code') { const r = await verifyCode(String(f.get('code')).replace(/\s/g, '')); if (r.ok) { location.assign(target); return } setError(r.error) }
      else if (mode === 'password') { const r = await signIn(email, String(f.get('password'))); if (r.ok) { if (r.data.mfa) setMode('code'); else { location.assign(target); return } } else setError(r.error) }
      else { const r = await sendLink(email, lang, next); if (r.ok) setMode('sent'); else setError(r.error) }
    } catch { setError('network') }
    setBusy(false)
  }
  const oauth = async (p: Provider) => {
    setBusy(true); setError('')
    try { const r = await startOAuth(p, lang, next); if (r.ok) { location.assign(r.data.url); return } setError(r.error) } catch { setError('network') }
    setBusy(false)
  }
  if (!open) return <div className="space-y-5"><p className="rounded-2xl bg-warn-soft px-4 py-3 font-semibold text-warn">{pick(lang, ERRORS.not_configured)}</p><Link href={href(lang, '/demo')} className="btn btn-primary w-full">{t('Open the live demo', 'Ouvrir la démo')}<ArrowRight size={18} className="nudge" /></Link></div>
  if (mode === 'sent') return <m.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center" role="status"><MailCheck size={44} className="mx-auto text-ok" /><p className="mt-3 text-xl font-bold">{t('Check your inbox', 'Regardez votre boîte mail')}</p><p className="mt-1 text-soft">{t('If this address can sign in, a link is on its way to', 'Si cette adresse peut se connecter, un lien est en route vers')} <b className="break-all">{email}</b>.</p><button type="button" className="link mt-5" onClick={() => setMode('link')}>{t('Use another address', 'Utiliser une autre adresse')}</button></m.div>
  return (
    <form onSubmit={submit} className="space-y-4">
      {mode !== 'code' && providers.length > 0 && <>
        {providers.map((p) => <button key={p} type="button" disabled={busy} onClick={() => oauth(p)} className="btn btn-quiet w-full">{MARKS[p].mark}{t(`Continue with ${MARKS[p].name}`, `Continuer avec ${MARKS[p].name}`)}</button>)}
        <p className="flex items-center gap-4 text-sm text-faint before:h-px before:flex-1 before:bg-ink/10 after:h-px after:flex-1 after:bg-ink/10">{t('or by email', 'ou par e-mail')}</p>
      </>}
      {mode === 'code' ? <div><label className="label" htmlFor="code">{t('Code from your authenticator app', 'Code de votre application d\'authentification')}</label><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className="field num text-center !text-2xl tracking-[.3em]" /></div> : <>
        <div><label className="label" htmlFor="email">{t('Work email', 'E-mail professionnel')}</label><input id="email" name="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" /></div>
        <AnimatePresence initial={false}>{mode === 'password' && <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-mx-1 overflow-hidden px-1"><label className="label" htmlFor="password">{t('Password', 'Mot de passe')}</label><input id="password" name="password" type="password" required autoComplete="current-password" maxLength={200} className="field mb-1" /></m.div>}</AnimatePresence></>}
      {error && <p role="alert" className="rounded-2xl bg-risk-soft px-4 py-3 font-semibold text-risk">{pick(lang, ERRORS[error] ?? ERRORS.failed)}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? t('One moment…', 'Un instant…') : mode === 'link' ? t('Send me a link', 'M\'envoyer un lien') : t('Sign in', 'Se connecter')}</button>
      {mode !== 'code' && <button type="button" className="link mx-auto block min-h-10" onClick={() => { setMode(mode === 'link' ? 'password' : 'link'); setError('') }}>{mode === 'link' ? t('I have a password', 'J\'ai un mot de passe') : t('Send me a link instead', 'M\'envoyer plutôt un lien')}</button>}
      {mode === 'link' && <p className="text-center text-sm text-faint">{t('No account yet? It is created for you. By continuing you accept the', 'Pas encore de compte ? Il se crée tout seul. En continuant, vous acceptez les')} <Link href={href(lang, '/terms')} className="underline underline-offset-2">{t('terms', 'conditions')}</Link>.</p>}
    </form>
  )
}
