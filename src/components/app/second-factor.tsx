'use client'
import { m, useReducedMotion } from 'framer-motion'
import { Check, KeyRound, QrCode, ScanLine, ShieldCheck, Smartphone } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { confirmFactor, startFactor } from '@/app/actions/account'
import { CopyButton } from '@/components/ui/code'
import { Sprite } from '@/components/ui/sprite'
import { practiceCode } from '@/lib/practice-code'
import { useWorkspace } from './context'
import { ERRORS } from './errors'
import { Field } from './ui'

/** Demandé : « quand l'utilisateur va créer son compte, il faut lui faire un mini tuto animé pour lui dire comment activer la double authentification ». */
export interface Factor { id: string; qr: string; secret: string; uri: string }
const digits = (s: string) => s.replace(/\D/g, '').slice(0, 6)
const split = (c: string) => `${c.slice(0, 3)} ${c.slice(3)}`
const CodeInput = ({ id, value, onChange, real = false }: { id: string; value: string; onChange: (v: string) => void; real?: boolean }) => <input id={id} name="code" value={value} onChange={(e) => onChange(digits(e.target.value))} inputMode="numeric" autoComplete={real ? 'one-time-code' : 'off'} required className="field num text-center !text-2xl tracking-[.3em]" />

/** The real thing: scan or open, type the code. The answer is said here, a toast would be hidden behind the dialog. */
export function FactorForm({ factor, onDone }: { factor: Factor; onDone: () => void }) {
  const { t, b, lang } = useWorkspace()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (code.length !== 6 || busy) return
    setBusy(true); setError('')
    let r: { ok: boolean; error?: string }
    try { r = await confirmFactor(factor.id, code) } catch { r = { ok: false, error: 'network' } }
    setBusy(false)
    if (r.ok) onDone(); else { setCode(''); setError(b(ERRORS[r.error ?? ''] ?? ERRORS.failed)) }
  }
  return (
    <form onSubmit={send} className="grid gap-6 sm:grid-cols-[210px_1fr] sm:items-center">
      <div className="flex flex-col items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={factor.qr} alt={t('Code to scan with your authenticator app', 'Code à scanner avec votre application d\'authentification')} width={200} height={200} className="rounded-3xl bg-white p-3 shadow-card" />
        {factor.uri.startsWith('otpauth://') && <a href={factor.uri} className="btn btn-quiet btn-sm sm:hidden"><Smartphone size={17} />{t('Add on this phone', 'Ajouter sur ce téléphone')}</a>}
      </div>
      <div className="min-w-0">
        <p className="text-sm text-soft">{t('Cannot scan it? Type this key:', 'Impossible de scanner ? Tapez cette clé :')}</p>
        <p className="mt-1.5 flex items-center gap-2 rounded-2xl bg-canvas p-1.5 pl-4"><code className="code min-w-0 flex-1 select-all break-all font-semibold">{factor.secret}</code><CopyButton text={factor.secret} lang={lang} className="bg-white" /></p>
        <p className="mb-5 mt-2 text-sm text-soft">{t('Keep it in your password manager: it saves you if you lose your phone.', 'Gardez-la dans votre gestionnaire de mots de passe : elle vous dépanne si vous perdez votre téléphone.')}</p>
        <Field id="totp" label={t('Six-digit code', 'Code à six chiffres')}><CodeInput id="totp" value={code} onChange={setCode} real /></Field>
        <p role="alert" className={error ? 'mt-2 font-semibold text-risk' : ''}>{error}</p>
        <button type="submit" disabled={busy || code.length !== 6} className="btn btn-primary mt-4 w-full">{t('Turn on', 'Activer')}</button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------------ the lesson */
const Phone = ({ children }: { children: ReactNode }) => <div className="h-52 w-32 shrink-0 rounded-[26px] bg-ink p-1.5 shadow-pop"><div className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-[20px] bg-white px-2 text-center">{children}</div></div>
const Scene = ({ children }: { children: ReactNode }) => <div className="relative flex h-60 items-center justify-center gap-5 overflow-hidden rounded-3xl bg-gradient-to-b from-brand-soft/70 to-canvas sm:gap-14">{children}</div>
/** Drawn for the lesson: three corners and a texture, nothing a real phone could read. */
const CELLS = Array.from({ length: 121 }, (_, i) => { const x = i % 11, y = Math.floor(i / 11), corner = (x < 3 && y < 3) || (x > 7 && y < 3) || (x < 3 && y > 7); return corner ? !((x === 1 || x === 9) && (y === 1 || y === 9)) : (x * 7 + y * 11 + x * y) % 5 < 2 })
const FakeQr = () => <svg viewBox="0 0 11 11" className="size-full" aria-hidden="true" shapeRendering="crispEdges">{CELLS.map((on, i) => on && <rect key={i} x={i % 11} y={Math.floor(i / 11)} width="1" height="1" fill="#1b1530" />)}</svg>
const STORES: [string, string, string][] = [
  ['Google Authenticator', 'https://apps.apple.com/app/google-authenticator/id388497605', 'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2'],
  ['Microsoft Authenticator', 'https://apps.apple.com/app/microsoft-authenticator/id983156458', 'https://play.google.com/store/apps/details?id=com.azure.authenticator'],
]

export function Scan({ done }: { done: () => void }) {
  const { t } = useWorkspace()
  const still = useReducedMotion()
  const [state, setState] = useState<'idle' | 'scan' | 'added'>('idle')
  useEffect(() => { if (state !== 'scan') return; const id = setTimeout(() => { setState('added'); done() }, still ? 60 : 1700); return () => clearTimeout(id) }, [state, still, done])
  return (
    <>
      <Scene>
        <div className="relative size-32 shrink-0 overflow-hidden rounded-3xl bg-white p-4 shadow-card"><FakeQr />
          {state === 'scan' && !still && <m.span aria-hidden="true" className="absolute inset-x-2 h-1 rounded-full bg-brand shadow-[0_0_14px_#7c3aed]" initial={{ top: '8%' }} animate={{ top: ['8%', '90%', '8%'] }} transition={{ duration: 1.6, ease: 'easeInOut' }} />}</div>
        <m.div animate={{ x: state === 'scan' ? -16 : 0, rotate: state === 'scan' ? -5 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
          <Phone>{state === 'added' ? <m.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 17 }} className="flex flex-col items-center"><Sprite id="sora" size={44} /><b className="mt-2 text-sm">Dojoburo</b><span className="mt-1 flex items-center gap-1 text-xs font-semibold text-ok"><Check size={13} />{t('Added', 'Ajouté')}</span></m.div>
            : <><span className={`grid size-20 place-items-center rounded-2xl border-3 border-dashed transition-colors ${state === 'scan' ? 'border-brand text-brand' : 'border-brand/30 text-brand/50'}`}><ScanLine size={34} /></span><span className="mt-3 text-xs font-semibold text-soft">{state === 'scan' ? t('Reading...', 'Lecture...') : t('Your app', 'Votre application')}</span></>}</Phone>
        </m.div>
      </Scene>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3"><button type="button" disabled={state === 'scan'} onClick={() => setState('scan')} className="btn btn-primary"><QrCode size={18} />{state === 'added' ? t('Scan again', 'Scanner à nouveau') : t('Scan', 'Scanner')}</button><p aria-live="polite" className="min-w-0 flex-1 basis-56 text-soft">{state === 'added' ? t('Your phone and Dojoburo now share a secret.', 'Votre téléphone et Dojoburo partagent maintenant un secret.') : ''}</p></div>
      <div className="mt-5 rounded-2xl bg-canvas p-4"><p className="font-semibold">{t('No app yet? They are free.', 'Pas encore d\'application ? Elles sont gratuites.')}</p>
        <ul className="mt-1">{STORES.map(([name, ios, android]) => <li key={name} className="flex flex-wrap items-center gap-x-3 text-sm"><span className="mr-auto text-soft">{name}</span><span className="flex gap-3">{[['iPhone', ios], ['Android', android]].map(([os, url]) => <a key={os} href={url} target="_blank" rel="noreferrer" aria-label={`${name}, ${os}`} className="link inline-flex min-h-9 items-center">{os}</a>)}</span></li>)}</ul></div>
    </>
  )
}

export function TypeCode({ done }: { done: () => void }) {
  const { t } = useWorkspace()
  const [tick, setTick] = useState(0)
  const [code, setCode] = useState('')
  const [state, setState] = useState<'idle' | 'wrong' | 'ok'>('idle')
  const left = 30 - (tick % 30), at = Math.floor(tick / 30)
  useEffect(() => { const id = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(id) }, [])
  const type = (v: string) => {
    setCode(v); setState('idle')
    if (v.length < 6) return
    // As in the real one, the code that has just changed is still accepted.
    if (v === practiceCode(at) || (at > 0 && v === practiceCode(at - 1))) { setState('ok'); done() } else setState('wrong')
  }
  return (
    <>
      <Scene>
        <Phone><Sprite id="sora" size={34} live={false} /><b className="mt-1 text-xs">Dojoburo</b>
          <m.span key={at} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} data-code className="num mt-2 whitespace-nowrap text-xl text-brand-deep">{split(practiceCode(at))}</m.span>
          <span className="mt-3 h-1.5 w-20 overflow-hidden rounded-full bg-sunken" aria-hidden="true"><span className="block h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${(left / 30) * 100}%` }} /></span><span className="num mt-1 text-xs text-soft">{left} s</span></Phone>
        <m.div key={state} animate={state === 'wrong' ? { x: [0, -9, 8, -5, 0] } : state === 'ok' ? { scale: [0.7, 1.12, 1] } : {}} transition={{ duration: 0.45 }} className={`grid size-24 shrink-0 place-items-center rounded-[28px] text-white shadow-pop transition-colors ${state === 'ok' ? 'bg-ok' : state === 'wrong' ? 'bg-risk' : 'bg-brand'}`}>{state === 'ok' ? <ShieldCheck size={44} /> : <KeyRound size={40} />}</m.div>
      </Scene>
      <div className="mt-4"><Field id="l-code" label={t('Practice code', 'Code d\'exercice')}><CodeInput id="l-code" value={code} onChange={type} /></Field>
        <p aria-live="polite" className={`mt-2 min-h-6 font-semibold ${state === 'ok' ? 'text-ok' : state === 'wrong' ? 'text-risk' : 'text-soft'}`}>{state === 'ok' ? t('That is it. The door opens.', 'C\'est ça. La porte s\'ouvre.') : state === 'wrong' ? t('Not this one. Look at the phone.', 'Pas celui-là. Regardez le téléphone.') : t('It changes every 30 seconds.', 'Il change toutes les 30 secondes.')}</p></div>
    </>
  )
}

export function RealFactor({ done }: { done: () => void }) {
  const w = useWorkspace()
  const { t, run } = w
  const [factor, setFactor] = useState<Factor | null>(null)
  const [busy, setBusy] = useState(false)
  const [on, setOn] = useState(!!w.snap.account?.secured)
  if (on) return (
    <div role="status" className="flex flex-col items-center py-6 text-center"><m.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 13 }} className="relative"><Sprite id="rin" size={104} /><span className="absolute -bottom-1 -right-3 grid size-12 place-items-center rounded-full bg-ok text-white shadow-pop"><ShieldCheck size={26} /></span></m.span>
      <p className="mt-6 text-2xl font-bold tracking-tight">{t('Your account is protected', 'Votre compte est protégé')}</p><p className="mt-1 max-w-sm text-soft">{t('At each sign-in, open your app and type its code.', 'À chaque connexion, ouvrez votre application et tapez son code.')}</p></div>
  )
  if (factor) return <FactorForm factor={factor} onDone={() => { setOn(true); done(); w.reload() }} />
  return (
    <div className="flex flex-col items-center rounded-3xl bg-gradient-to-b from-brand-soft/70 to-canvas px-5 py-8 text-center"><Sprite id="rin" size={88} /><p className="mt-4 max-w-sm font-semibold">{t('Have your phone and your app ready.', 'Préparez votre téléphone et votre application.')}</p>
      <button type="button" disabled={busy} onClick={async () => { setBusy(true); const r = await run(startFactor()); setBusy(false); if (r) setFactor(r) }} className="btn btn-primary mt-5"><QrCode size={18} />{t('Show my code', 'Afficher mon code')}</button></div>
  )
}
