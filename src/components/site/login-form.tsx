'use client'
import Link from 'next/link'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowRight, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { sendLink, signIn, verifyCode } from '@/app/actions/account'
import { ERRORS } from '@/components/app/errors'
import { href, pick, tr, type Lang } from '@/lib/i18n'

export function LoginForm({ lang, next, step, error: first, open }: { lang: Lang; next?: string; step?: string; error?: string; open: boolean }) {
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
  if (!open) return <div className="space-y-5"><p className="rounded-2xl bg-warn-soft px-4 py-3 font-semibold text-warn">{pick(lang, ERRORS.not_configured)}</p><Link href={href(lang, '/demo')} className="btn btn-primary w-full">{t('Open the live demo', 'Ouvrir la démo')}<ArrowRight size={18} className="nudge" /></Link></div>
  if (mode === 'sent') return <m.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center" role="status"><MailCheck size={44} className="mx-auto text-ok" /><p className="mt-3 text-xl font-bold">{t('Check your inbox', 'Regardez votre boîte mail')}</p><p className="mt-1 text-soft">{t('If this address can sign in, a link is on its way to', 'Si cette adresse peut se connecter, un lien est en route vers')} <b className="break-all">{email}</b>.</p><button type="button" className="link mt-5" onClick={() => setMode('link')}>{t('Use another address', 'Utiliser une autre adresse')}</button></m.div>
  return (
    <form onSubmit={submit} className="space-y-4">
      {mode === 'code' ? <div><label className="label" htmlFor="code">{t('Code from your authenticator app', 'Code de votre application d\'authentification')}</label><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus className="field num text-center !text-2xl tracking-[.3em]" /></div> : <>
        <div><label className="label" htmlFor="email">{t('Work email', 'E-mail professionnel')}</label><input id="email" name="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" /></div>
        <AnimatePresence initial={false}>{mode === 'password' && <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="-mx-1 overflow-hidden px-1"><label className="label" htmlFor="password">{t('Password', 'Mot de passe')}</label><input id="password" name="password" type="password" required autoComplete="current-password" maxLength={200} className="field mb-1" /></m.div>}</AnimatePresence></>}
      {error && <p role="alert" className="rounded-2xl bg-risk-soft px-4 py-3 font-semibold text-risk">{pick(lang, ERRORS[error] ?? ERRORS.failed)}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? t('One moment…', 'Un instant…') : mode === 'link' ? t('Send me a link', 'M\'envoyer un lien') : t('Sign in', 'Se connecter')}</button>
      {mode !== 'code' && <button type="button" className="link mx-auto block min-h-10" onClick={() => { setMode(mode === 'link' ? 'password' : 'link'); setError('') }}>{mode === 'link' ? t('I have a password', 'J\'ai un mot de passe') : t('Send me a link instead', 'M\'envoyer plutôt un lien')}</button>}
      {mode === 'link' && <p className="text-center text-sm text-faint">{t('No account yet? The link creates it. By continuing you accept the', 'Pas encore de compte ? Le lien le crée. En continuant, vous acceptez les')} <Link href={href(lang, '/terms')} className="underline underline-offset-2">{t('terms', 'conditions')}</Link>.</p>}
    </form>
  )
}
