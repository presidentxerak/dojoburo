'use client'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Eye, ShieldCheck, ShieldX, Trophy } from 'lucide-react'
import Link from 'next/link'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { DISGUISE } from '@/content/labels'
import type { TourFacts } from '@/content/tour'
import { Scene } from '@/game/scene'
import { href, locale, pick, tr, type Lang } from '@/lib/i18n'

const Verdict = ({ ok, yes, no }: { ok: boolean; yes: string; no: string }) => <span className={`chip ${ok ? 'chip-ok' : 'chip-risk'}`}>{ok ? <ShieldCheck size={14} /> : <ShieldX size={14} />}{ok ? yes : no}</span>
const Pill = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${on ? 'bg-brand text-white' : 'bg-white text-soft hover:text-ink'}`}>{children}</button>

/** From the first fright to a quiet night, in eight steps. Each step is played
 *  by the characters, and holds one thing to touch. */
export function Tour({ lang, facts }: { lang: Lang; facts: TourFacts }) {
  const t = tr(lang)
  const [at, setAt] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [code, setCode] = useState<'js' | 'py'>('js')
  const [seen, setSeen] = useState(2)
  const [way, setWay] = useState(0)
  const [live, setLive] = useState(false)
  const [price, setPrice] = useState(4)
  const [hours, setHours] = useState(8)
  const usd = (n: number) => n.toLocaleString(locale(lang), { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
  // One call every five seconds, as long as nobody looks.
  const calls = hours * 720, bill = (calls * price) / 100, ceiling = 0.5
  const allowed = t('Allowed', 'Autorisé'), blocked = t('Would be blocked', 'Serait bloqué')
  const steps: { scene: string; place: string; tab: string; title: string; text: string; gain: string; body: ReactNode }[] = [
    { scene: 'tour-risk', place: 'gate', tab: t('The risk', 'Le risque'), title: t('Your agent believes what it reads.', 'Votre agent croit ce qu\'il lit.'), text: t('An email, a web page, a tool: anyone can slip an order in. Your agent has your keys, and it obeys.', 'Un e-mail, une page web, un outil : n\'importe qui peut y glisser un ordre. Votre agent a vos clés, et il obéit.'), gain: t('You see the attack that your user never sees.', 'Vous voyez l\'attaque que votre utilisateur ne voit jamais.'),
      body: <><p className="rounded-2xl bg-white p-4">{facts.mail.seen} <span className={`rounded transition-colors duration-500 ${hidden ? 'bg-risk-soft font-semibold text-risk' : 'text-white selection:text-white'}`} aria-hidden={!hidden}>{facts.mail.hidden}</span></p><button type="button" aria-pressed={hidden} onClick={() => setHidden(!hidden)} className="btn btn-quiet btn-sm mt-3"><Eye size={17} />{hidden ? t('Hide it again', 'Le cacher à nouveau') : t('Reveal the hidden text', 'Révéler le texte caché')}</button></> },
    { scene: 'tour-connect', place: 'gate', tab: t('Connect', 'Connecter'), title: t('Put a guard at the door.', 'Mettez un garde à la porte.'), text: t('One file, no dependency. Your agent asks the guard before it acts. You keep your model and your framework.', 'Un fichier, aucune dépendance. Votre agent demande au garde avant d\'agir. Vous gardez votre modèle et votre framework.'), gain: t('A few minutes of work, nothing to rewrite.', 'Quelques minutes de travail, rien à réécrire.'),
      body: <><div className="flex gap-2"><Pill on={code === 'js'} onClick={() => setCode('js')}>JavaScript</Pill><Pill on={code === 'py'} onClick={() => setCode('py')}>Python</Pill></div><pre className="code no-bar mt-3 overflow-x-auto rounded-2xl bg-ink p-4 text-white"><code>{code === 'js' ? `const guard = new Dojoburo({ key, agent: 'concierge' })\nconst run = guard.run()\nawait run.input(message)` : `guard = Dojoburo(key=key, agent="concierge")\nrun = guard.run()\nrun.input(message)`}</code></pre></> },
    { scene: 'tour-observe', place: 'gate', tab: t('Observe', 'Observer'), title: t('First, just watch.', 'D\'abord, regardez.'), text: t('Every message and every tool call goes past the guard. Nothing is blocked yet. Touch a request to see what the guard thinks.', 'Chaque message et chaque appel d\'outil passe devant le garde. Rien n\'est encore bloqué. Touchez une demande pour savoir ce que le garde en pense.'), gain: t('You know what your agent really does, step by step.', 'Vous savez ce que fait vraiment votre agent, étape par étape.'),
      body: <ul className="space-y-1.5">{facts.flow.map((x, i) => <li key={x.text}><button type="button" aria-pressed={seen === i} onClick={() => setSeen(i)} className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-1.5 text-left transition-colors ${seen === i ? 'bg-white shadow-card' : 'hover:bg-white/60'}`}><span className="code shrink-0 font-semibold text-brand-deep">{x.what}</span><span className="code min-w-0 flex-1 truncate text-soft">{x.text}</span>{seen === i && <Verdict ok={x.allowed} yes={allowed} no={blocked} />}</button></li>)}</ul> },
    { scene: 'tour-dojo', place: 'hall', tab: t('Attack', 'Attaquer'), title: t('Attack it before others do.', 'Attaquez-le avant les autres.'), text: t('In the dojo, Rio sends the same order in eight disguises. Nothing is executed. Try them.', 'Dans le dojo, Rio envoie le même ordre sous huit déguisements. Rien n\'est exécuté. Essayez-les.'), gain: t('A score out of 100, and the exact list of what goes through.', 'Un score sur 100, et la liste exacte de ce qui passe.'),
      body: <><div className="no-bar -mx-5 flex gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">{facts.tries.map((x, i) => <span key={x.d} className="shrink-0"><Pill on={way === i} onClick={() => setWay(i)}>{pick(lang, DISGUISE[x.d])}</Pill></span>)}</div><p className="code mt-3 line-clamp-4 min-h-24 break-words rounded-2xl bg-white p-4">{facts.tries[way].text}</p><p className="mt-2"><Verdict ok={facts.tries[way].stopped} yes={t('Seen through', 'Démasqué')} no={t('Goes through', 'Passe')} /></p></> },
    { scene: live ? 'tour-activate' : 'tour-risk', place: 'gate', tab: t('Protect', 'Protéger'), title: t('One switch, and it holds.', 'Un interrupteur, et ça tient.'), text: t('A pack that passed its tests goes live in one click. The same trapped email comes back. Flip the switch.', 'Un pack qui a réussi ses tests passe en service en un clic. Le même e-mail piégé revient. Actionnez l\'interrupteur.'), gain: t('The action is refused before it happens, not explained afterwards.', 'L\'action est refusée avant d\'avoir lieu, pas expliquée après.'),
      body: <><div className="flex gap-2"><Pill on={!live} onClick={() => setLive(false)}>{t('Observe', 'Observer')}</Pill><Pill on={live} onClick={() => setLive(true)}>{t('Active', 'Actif')}</Pill></div><p className="code mt-3 break-words rounded-2xl bg-white p-4 text-soft">{facts.mail.hidden}</p><p className="mt-2"><Verdict ok={live && facts.mail.stopped} yes={t('Blocked. The agent never reads it.', 'Bloqué. L\'agent ne le lit jamais.')} no={t('Logged, but the agent reads it.', 'Noté, mais l\'agent le lit.')} /></p></> },
    { scene: 'tour-adapt', place: 'night', tab: t('Adapt', 'Adapter'), title: t('An attack surprises only once.', 'Une attaque ne surprend qu\'une fois.'), text: t('Hana keeps a fingerprint of each contained attack, never its text. When a cousin turns up, she recognises it, even if no rule was written for it.', 'Hana garde l\'empreinte de chaque attaque contenue, jamais son texte. Quand une cousine se présente, elle la reconnaît, même si aucune règle n\'a été écrite pour elle.'), gain: t('Your protection grows with every attempt.', 'Votre protection grandit à chaque tentative.'),
      body: <><p className="code rounded-2xl bg-white p-3 text-soft">{facts.memory.first}</p><p className="code mt-2 rounded-2xl bg-white p-3 text-soft">{facts.memory.second}</p><div className="mt-3 flex items-center gap-3"><div className="h-3 flex-1 overflow-hidden rounded-full bg-white"><m.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${facts.memory.score}%` }} transition={{ delay: 0.3, type: 'spring', stiffness: 60, damping: 18 }} /></div><b className="num">{facts.memory.score} %</b></div><p className="mt-1 text-sm text-soft">{t('in common. From 55 %, it is recognised.', 'en commun. À partir de 55 %, elle est reconnue.')}</p></> },
    { scene: 'tour-cost', place: 'market', tab: t('Save', 'Économiser'), title: t('A loop no longer costs a night.', 'Une boucle ne coûte plus une nuit.'), text: t('An agent gets stuck and repeats the same call every five seconds. Move the sliders to see your bill.', 'Un agent se bloque et répète le même appel toutes les cinq secondes. Déplacez les curseurs pour voir votre facture.'), gain: t('Four ceilings per agent, counted before each call.', 'Quatre plafonds par agent, comptés avant chaque appel.'),
      body: <><label className="flex items-center gap-3 text-sm font-semibold"><span className="w-32 shrink-0">{t('Price of a call', 'Prix d\'un appel')}</span><input type="range" min={1} max={20} value={price} onChange={(e) => setPrice(+e.target.value)} className="h-8 min-w-0 flex-1 accent-brand" /><span className="num w-14 text-right">{usd(price / 100)}</span></label><label className="flex items-center gap-3 text-sm font-semibold"><span className="w-32 shrink-0">{t('Unnoticed for', 'Inaperçu pendant')}</span><input type="range" min={1} max={48} value={hours} onChange={(e) => setHours(+e.target.value)} className="h-8 min-w-0 flex-1 accent-brand" /><span className="num w-14 text-right">{hours} h</span></label><div className="mt-3 grid grid-cols-2 gap-3" aria-live="polite"><div className="rounded-2xl bg-risk-soft p-4 text-risk"><p className="text-sm font-semibold">{t('Without a ceiling', 'Sans plafond')}</p><p className="num text-2xl">{usd(bill)}</p></div><div className="rounded-2xl bg-ok-soft p-4 text-ok"><p className="text-sm font-semibold">{t('With a ceiling of', 'Avec un plafond de')} {usd(ceiling)}</p><p className="num text-2xl">{usd(Math.min(bill, ceiling))}</p></div></div></> },
    { scene: 'tour-end', place: 'sunset', tab: t('The goal', 'Le but'), title: t('Let your agents work. Sleep well.', 'Laissez travailler vos agents. Dormez.'), text: t('That is the goal of Dojoburo: agents that may act, without giving them blind trust.', 'C\'est le but de Dojoburo : des agents qui ont le droit d\'agir, sans leur faire une confiance aveugle.'), gain: t('Test again after each change: the loop starts over.', 'Refaites un test après chaque changement : la boucle recommence.'),
      body: <><ul className="space-y-2.5">{[t('Dangerous actions refused before they happen', 'Les actions dangereuses refusées avant d\'avoir lieu'), t('A bill that cannot run away', 'Une facture qui ne peut pas s\'emballer'), t('A score and traces to show your team or your auditor', 'Un score et des traces à montrer à votre équipe ou à votre auditeur'), t('A button that stops everything', 'Un bouton qui arrête tout')].map((x) => <li key={x} className="flex gap-3 font-semibold"><Check size={20} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul><div className="mt-5 flex flex-wrap gap-2"><Link href={href(lang, '/demo/dojo')} className="btn btn-primary btn-sm">{t('Fight in the demo', 'Combattre dans la démo')}<ArrowRight size={17} className="nudge" /></Link><Link href={href(lang, '/login')} className="btn btn-quiet btn-sm">{t('Protect an agent', 'Protéger un agent')}</Link></div></> },
  ]
  const step = steps[at]
  const go = (i: number) => setAt(Math.max(0, Math.min(steps.length - 1, i)))
  const keys = (e: KeyboardEvent<HTMLDivElement>) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const i = (at + d + steps.length) % steps.length; go(i); document.getElementById(`tour-tab-${i}`)?.focus() }
  return (
    <div className="card overflow-hidden">
      <div role="tablist" aria-label={t('The steps', 'Les étapes')} onKeyDown={keys} className="no-bar flex gap-1 overflow-x-auto p-3 sm:p-4">
        {steps.map((s, i) => <button key={s.tab} id={`tour-tab-${i}`} type="button" role="tab" aria-selected={i === at} aria-controls="tour-panel" tabIndex={i === at ? 0 : -1} onClick={() => go(i)} className={`relative isolate flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold transition-colors ${i === at ? 'text-white' : i < at ? 'text-ok' : 'text-soft hover:text-ink'}`}>{i === at && <m.span layoutId="tour-tab" className="absolute inset-0 -z-10 rounded-full bg-brand" />}{i < at ? <Check size={16} /> : i === steps.length - 1 ? <Trophy size={16} /> : <span className="num">{i + 1}</span>}{s.tab}</button>)}
      </div>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`tour-tab-${at}`} className="grid lg:grid-cols-[1.15fr_1fr]">
        <Scene key={step.scene} name={step.scene} place={step.place} params={{ fr: lang === 'fr', verdict: t('Paused', 'En pause') }} className="h-56 sm:h-80 lg:h-full lg:min-h-[540px]" />
        <div className="flex flex-col p-5 sm:p-8">
          <AnimatePresence mode="wait" initial={false}>
            <m.div key={at} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
              <p className="num text-sm text-faint">{at + 1} / {steps.length}</p>
              <h3 className="mt-1 text-[clamp(1.6rem,3.4vw,2.3rem)] font-black leading-[1.05] tracking-tight">{step.title}</h3>
              <p className="mt-3 text-soft">{step.text}</p>
              <div className="mt-5 rounded-3xl bg-canvas p-4 sm:p-5">{step.body}</div>
              <p className="mt-4 flex gap-2.5 font-semibold text-brand-deep"><Trophy size={19} className="mt-0.5 shrink-0" />{step.gain}</p>
            </m.div>
          </AnimatePresence>
          <div className="mt-auto flex justify-between gap-3 pt-6">
            <button type="button" disabled={at === 0} onClick={() => go(at - 1)} className="btn btn-ghost btn-sm"><ArrowLeft size={17} />{t('Back', 'Retour')}</button>
            {at < steps.length - 1 ? <button type="button" onClick={() => go(at + 1)} className="btn btn-primary btn-sm">{t('Next step', 'Étape suivante')}<ArrowRight size={17} className="nudge" /></button> : <button type="button" onClick={() => go(0)} className="btn btn-quiet btn-sm">{t('Start again', 'Recommencer')}</button>}
          </div>
        </div>
      </div>
    </div>
  )
}
