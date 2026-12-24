import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Check, CirclePause, Eye, Fingerprint, KeyRound, Radar, ShieldCheck, ShieldX, Timer, type LucideIcon } from 'lucide-react'
import { CodeBlock } from '@/components/ui/code'
import { JsonLd } from '@/components/ui/json-ld'
import { HeroLayer, Parallax, Rise } from '@/components/ui/motion'
import { Art, Sprite } from '@/components/ui/sprite'
import { CostChart } from '@/components/site/cost-chart'
import { PackCard } from '@/components/site/pack-card'
import { Playground } from '@/components/site/playground'
import { Section } from '@/components/site/section'
import { ACTION } from '@/content/labels'
import { CREW } from '@/content/crew'
import { DEMO_AGENTS, DEMO_EVENTS, demoPacks, judge } from '@/content/demo'
import { redact } from '@/engine'
import { BUILTIN, publicPacks, selfScore } from '@/lib/catalog'
import { SITE_URL } from '@/lib/env'
import { href, pick, tr, type Lang } from '@/lib/i18n'
import { meta, organization, NAME, SUBTITLE, TAGLINE, url } from '@/lib/seo'

export const revalidate = 3600
type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  return { ...meta(lang, '/', `${NAME} · ${TAGLINE[lang]}`, SUBTITLE[lang]), title: { absolute: `${NAME} · ${TAGLINE[lang]}` } }
}

/** Three decisions taken by the engine on the demo events, at build time. */
const live = [16, 12, 1].map((i) => ({ e: DEMO_EVENTS[i], v: judge(DEMO_EVENTS[i], demoPacks(BUILTIN)), a: DEMO_AGENTS.find((a) => a.slug === DEMO_EVENTS[i].agent)! }))

export default async function Home({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  const packs = await publicPacks()
  const s = selfScore(packs)
  const loop: { room: string; who: string; title: string; text: string; icon: LucideIcon; note: string }[] = [
    { room: 'room-test', who: 'rio', title: t('Test', 'Tester'), icon: Radar, text: t('Rio replays real attack patterns against your agent, in clear and in disguise. Nothing is executed: tool calls are only described to the guard.', 'Rio rejoue de vrais schémas d\'attaque contre votre agent, en clair et déguisés. Rien n\'est exécuté : les appels d\'outils sont seulement décrits au garde.'), note: t('You get a robustness score, and the list of what went through.', 'Vous obtenez un score de robustesse, et la liste de ce qui est passé.') },
    { room: 'room-guard', who: 'rin', title: t('Contain', 'Contenir'), icon: ShieldCheck, text: t('A tested pack goes live in one click. From then on, Rin answers before each action: allowed, blocked, or agent paused.', 'Un pack testé passe en production en un clic. Dès lors, Rin répond avant chaque action : autorisée, bloquée, ou agent mis en pause.'), note: t('An untested pack cannot be enforced. The database refuses it.', 'Un pack non testé ne peut pas être activé. La base de données le refuse.') },
    { room: 'room-memory', who: 'hana', title: t('Adapt', 'Adapter'), icon: Fingerprint, text: t('Each contained attack leaves a fingerprint. Hana recognises its variants, and the guard tightens by itself while you are under attack.', 'Chaque attaque contenue laisse une empreinte. Hana reconnaît ses variantes, et le garde se durcit de lui-même tant que vous êtes attaqué.'), note: t('New packs arrive without a deployment, first in observation.', 'Les nouveaux packs arrivent sans déploiement, d\'abord en observation.') },
  ]
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@graph': [organization, { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: NAME, inLanguage: ['en', 'fr'], publisher: { '@id': organization['@id'] } }, {
        '@type': 'SoftwareApplication', '@id': `${SITE_URL}/#app`, name: NAME, url: url(lang, '/'), description: SUBTITLE[lang], applicationCategory: 'SecurityApplication', operatingSystem: 'Web', inLanguage: lang, publisher: { '@id': organization['@id'] },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, featureList: ['Red teaming of AI agents', 'Runtime guard before each action', 'Versioned open threat packs', 'Kill switch', 'Cost ceilings and loop detection', 'Immune memory of past attacks'],
      }] }} />

      {/* ------------------------------------------------------------ opening */}
      <div className="relative isolate overflow-hidden bg-gradient-to-b from-[#bfe0ff] via-[#dcedff] to-canvas">
        <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
          <HeroLayer by={260} className="absolute inset-x-0 top-24 h-64">
            {[[1, 0, 110, 176, -22], [2, 330, 150, 132, -118], [3, 420, 128, 220, -40]].map(([n, top, time, w, delay]) => <div key={n} className="drift absolute left-0" style={{ top, width: w, ['--t' as string]: `${time}s`, animationDelay: `${delay}s` }}><Art name={`cloud-${n}`} w={44} h={18} priority className="h-auto w-full opacity-75" /></div>)}
          </HeroLayer>
        </div>
        <div className="relative z-10 mx-auto max-w-5xl px-5 pt-32 text-center sm:pt-40">
          <h1 className="text-[clamp(2.9rem,9.6vw,7.2rem)]">{TAGLINE[lang]}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-ink/75 sm:text-xl">{SUBTITLE[lang]}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={href(lang, '/login')} className="btn btn-primary">{t('Protect an agent', 'Protéger un agent')}<ArrowRight size={19} className="nudge" /></Link>
            <Link href={href(lang, '/demo')} className="btn btn-quiet">{t('Open the live demo', 'Ouvrir la démo')}</Link>
          </div>
        </div>
        <div className="relative mt-6 h-[430px] sm:mt-2 sm:h-[560px]" aria-hidden="true">
          <HeroLayer by={170} className="absolute inset-x-0 bottom-24 h-52 sm:h-72"><div className="pixel h-full bg-[url(/art/hills-far.png)] bg-[length:auto_100%] bg-repeat-x" /></HeroLayer>
          <HeroLayer by={110} className="absolute inset-x-0 bottom-10 h-44 sm:h-60"><div className="pixel h-full bg-[url(/art/hills-mid.png)] bg-[length:auto_100%] bg-repeat-x" /></HeroLayer>
          <HeroLayer by={60} className="absolute inset-x-0 bottom-0 flex justify-center"><Art name="dojo" w={160} h={202} priority className="h-[340px] w-auto max-w-none sm:h-[484px]" /></HeroLayer>
          <div className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-4xl items-end justify-between px-3 pb-8 sm:px-10 sm:pb-14">
            <span className="flex items-end gap-1 sm:gap-4"><Sprite id="rio" size={58} className="sm:!w-[84px]" /><Sprite id="emi" size={50} className="hidden sm:inline-block sm:!w-[72px]" /></span>
            <span className="flex items-end gap-1 sm:gap-4"><Sprite id="rin" size={58} className="sm:!w-[84px]" /><Sprite id="hana" size={50} className="hidden sm:inline-block sm:!w-[72px]" /></span>
          </div>
          <div className="pixel absolute inset-x-0 bottom-0 h-20 translate-y-3 bg-[url(/art/hills-near.png)] bg-[length:auto_100%] bg-repeat-x sm:h-32 sm:translate-y-4" />
        </div>
      </div>

      {/* The decisions, above the ground line */}
      <div className="relative z-20 mx-auto -mt-4 grid max-w-6xl gap-4 px-5 sm:-mt-8 md:grid-cols-3">
        {live.map(({ e, v, a }, i) => (
          <Rise key={e.run + e.stage} delay={i * 0.08} className="h-full">
            <div className="card card-live flex h-full gap-4 p-5">
              <Sprite id={a.character} size={48} className="hop" />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-bold">{a.name}<span className={`chip ${ACTION[v.action].chip}`}>{v.allowed ? <Check size={13} /> : v.action === 'pause' ? <CirclePause size={13} /> : <ShieldX size={13} />}{pick(lang, ACTION[v.action].done)}</span></p>
                <p className="code mt-1 line-clamp-2 break-words text-soft">{redact(e.tool ? `${e.tool.name} ${e.tool.args}` : e.content!, 96)}</p>
                <p className="mt-1 text-sm text-faint">{v.rule_id ? pick(lang, v.reason) : t('Declared tool, usual request', 'Outil déclaré, demande habituelle')}</p>
              </div>
            </div>
          </Rise>
        ))}
      </div>

      {/* --------------------------------------------------------- playground */}
      <Section id="try" title={t('Go on, attack it.', 'Allez-y, attaquez-le.')} lead={t('Every action of an agent is a request. Dojoburo answers it before anything happens.', 'Chaque action d\'un agent est une demande. Dojoburo y répond avant que quoi que ce soit n\'arrive.')}>
        <Playground lang={lang} />
      </Section>

      {/* --------------------------------------------------------------- loop */}
      <Section id="loop" wide title={t('Test, contain, adapt. Then again.', 'Tester, contenir, adapter. Et recommencer.')} lead={t('What you prove in the dojo is exactly what protects you in production: same engine, same rules.', 'Ce que vous prouvez dans le dojo est exactement ce qui vous protège en production : même moteur, mêmes règles.')}>
        <ol className="grid gap-6 lg:grid-cols-3 lg:gap-8">
          {loop.map((step, i) => (
            <li key={step.title} className={i === 1 ? 'lg:mt-14' : i === 2 ? 'lg:mt-28' : ''}>
              <Parallax by={18 + i * 14}>
                <article className="card card-live overflow-hidden">
                  <div className="relative" aria-hidden="true"><Art name={step.room} w={160} h={64} className="h-auto w-full" /><Sprite id={step.who} size={64} className="hop !absolute bottom-0 left-[62%]" /></div>
                  <div className="p-6 sm:p-7">
                    <h3 className="flex items-center gap-3 text-2xl"><span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand-deep"><step.icon size={22} /></span>{step.title}</h3>
                    <p className="mt-4 text-soft">{step.text}</p>
                    <p className="mt-4 rounded-2xl bg-canvas px-4 py-3 font-semibold">{step.note}</p>
                  </div>
                </article>
              </Parallax>
            </li>
          ))}
        </ol>
      </Section>

      {/* -------------------------------------------------------------- packs */}
      <Section id="packs" title={t('Protection you can read.', 'Une protection que l\'on peut lire.')} lead={t('A threat pack is a small, versioned file: its rules, its own attacks, and the legitimate cases it must never block. No black box.', 'Un pack de menaces est un petit fichier versionné : ses règles, ses propres attaques, et les cas légitimes qu\'il ne doit jamais bloquer. Aucune boîte noire.')}>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{packs.slice(0, 6).map((p, i) => <Rise key={p.slug} delay={(i % 3) * 0.06} className="h-full"><PackCard pack={p} lang={lang} /></Rise>)}</div>
        <Rise className="mt-8"><Link href={href(lang, '/threats')} className="btn btn-quiet">{t(`See the ${packs.length} packs`, `Voir les ${packs.length} packs`)}<ArrowRight size={18} className="nudge" /></Link></Rise>
        <Rise className="mt-14">
          <div className="card grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-9">
            <div><h3 className="text-2xl">{t('We publish our own score.', 'Nous publions notre propre score.')}</h3>
              <p className="mt-2 max-w-xl text-soft">{t('Recomputed at every release on the scenarios of the packs, disguises included. It measures known patterns: no filter stops everything, which is why ceilings and the kill switch exist.', 'Recalculé à chaque version sur les scénarios des packs, déguisements compris. Il mesure des schémas connus : aucun filtre n\'arrête tout, c\'est pourquoi les plafonds et le coupe-circuit existent.')}</p></div>
            <dl className="flex gap-8 sm:gap-12">
              <div><dd className="num text-4xl sm:text-5xl">{s.contained}<span className="text-xl text-faint sm:text-2xl"> / {s.attacks}</span></dd><dt className="mt-1 text-sm text-soft">{t('attacks contained', 'attaques contenues')}</dt></div>
              <div><dd className="num text-4xl sm:text-5xl">{s.falsePositives}<span className="text-xl text-faint sm:text-2xl"> / {s.legitimate}</span></dd><dt className="mt-1 text-sm text-soft">{t('legitimate cases blocked', 'cas légitimes bloqués')}</dt></div>
            </dl>
          </div>
        </Rise>
      </Section>

      {/* ------------------------------------------------------------- finops */}
      <Section id="costs" title={t('An agent that loops spends your money.', 'Un agent qui boucle dépense votre argent.')}>
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <Parallax by={26}><CostChart lang={lang} /></Parallax>
          <Rise>
            <ul className="space-y-6">
              {([[Timer, t('Four ceilings per agent', 'Quatre plafonds par agent'), t('Dollars and tokens per run, steps per run, dollars per day. The guard counts them before each call.', 'Dollars et tokens par exécution, étapes par exécution, dollars par jour. Le garde les compte avant chaque appel.')],
                [Eye, t('Loops seen at the sixth turn', 'Les boucles vues au sixième tour'), t('The same call repeated again and again is recognised, even when it costs almost nothing.', 'Le même appel répété encore et encore est reconnu, même s\'il ne coûte presque rien.')],
                [CirclePause, t('A kill switch that is really wired', 'Un coupe-circuit vraiment branché'), t('One agent or the whole workspace. Your own system is told by a signed webhook.', 'Un agent ou l\'espace entier. Votre propre système est prévenu par un webhook signé.')]] as [LucideIcon, string, string][]).map(([Icon, title, text]) => (
                <li key={title} className="flex gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-brand shadow-card"><Icon size={22} /></span><div><h3 className="text-xl">{title}</h3><p className="mt-1 text-soft">{text}</p></div></li>
              ))}
            </ul>
            <div className="mt-8 flex items-center gap-4"><Sprite id="ume" size={60} /><p className="card rounded-bl-md px-5 py-3 font-semibold">{t('I count, so you can sleep.', 'Je compte, pour que vous dormiez.')}</p></div>
          </Rise>
        </div>
      </Section>

      {/* --------------------------------------------------------------- crew */}
      <Section id="crew" wide title={t('Meet the dojo.', 'Voici le dojo.')} lead={t('Ten characters, ten posts. You will meet them again in the dashboard, where each one speaks about their subject.', 'Dix personnages, dix postes. Vous les retrouverez dans le tableau de bord, où chacun parle de son sujet.')}>
        <ul tabIndex={0} aria-label={t('The ten characters', 'Les dix personnages')} className="no-bar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-10 pt-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-5">
          {CREW.map((c) => (
            <li key={c.id} className="w-[74vw] max-w-72 shrink-0 snap-center md:w-auto md:max-w-none">
              <article className="card card-live flex h-full flex-col p-6"><Sprite id={c.id} size={78} className="hop" /><h3 className="mt-4 text-xl">{c.name}</h3><p className="font-semibold text-brand-deep">{pick(lang, c.role)}</p><p className="mt-2 text-soft">{pick(lang, c.line)}</p></article>
            </li>
          ))}
        </ul>
      </Section>

      {/* -------------------------------------------------------- integration */}
      <Section id="connect" title={t('Three minutes to connect.', 'Trois minutes pour connecter.')} lead={t('One file without dependency, in JavaScript or Python. If your agent can send an HTTP request, it can be protected.', 'Un fichier sans dépendance, en JavaScript ou en Python. Si votre agent sait envoyer une requête HTTP, il peut être protégé.')}>
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Rise><CodeBlock lang={lang} title="agent.mjs" code={`import { Dojoburo } from './dojoburo.mjs'

const guard = new Dojoburo({ key: process.env.DOJOBURO_KEY, agent: 'support-concierge' })

const run = guard.run()                       // one run, one budget
await run.input(message)                      // throws if the message is an attack
const result = await run.tool('send_email', args, () => sendEmail(args))
await run.usage({ tokens: 1840, cost_usd: 0.006 })`} /></Rise>
          <Rise delay={0.08}>
            <div className="card p-6 sm:p-7">
              <Sprite id="haru" size={64} />
              <ul className="mt-5 space-y-3">{[t('The key is shown once, and stored as a keyed digest.', 'La clé s\'affiche une fois et n\'est stockée que sous forme d\'empreinte.'), t('Secrets, card numbers and emails are masked before a trace is written.', 'Les secrets, numéros de carte et e-mails sont masqués avant l\'écriture d\'une trace.'), t('You choose what happens if the guard cannot be reached: stop, or continue.', 'Vous choisissez ce qui se passe si le garde est injoignable : arrêter, ou continuer.')].map((x) => <li key={x} className="flex gap-3"><Check size={20} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
              <Link href={href(lang, '/docs')} className="btn btn-quiet mt-6">{t('Read the docs', 'Lire la documentation')}<ArrowRight size={18} className="nudge" /></Link>
            </div>
          </Rise>
        </div>
      </Section>

      {/* ------------------------------------------------------------- shield */}
      <Section id="shield" title={t('The dojo defends itself too.', 'Le dojo se défend lui aussi.')} lead={t('A security tool is a target. Dojoburo learns from the attacks it receives, without waiting for a release.', 'Un outil de sécurité est une cible. Dojoburo apprend des attaques qu\'il reçoit, sans attendre une nouvelle version.')}>
        <div className="grid gap-5 md:grid-cols-3">
          {([[Radar, t('Scanners walk into traps', 'Les scanners tombent dans des pièges'), t('Probes, scraping tools and decoy links raise the score of a visitor. Each ban lasts longer than the last.', 'Les sondes, les outils d\'aspiration et les liens leurres font monter le score d\'un visiteur. Chaque bannissement dure plus que le précédent.')],
            [ShieldCheck, t('Tolerance follows the threat', 'La tolérance suit la menace'), t('During a wave of attacks, limits tighten for everyone who misbehaves, then relax by themselves.', 'Pendant une vague d\'attaques, les limites se resserrent pour ceux qui se comportent mal, puis se relâchent d\'elles-mêmes.')],
            [KeyRound, t('Isolation held by the database', 'Une isolation tenue par la base'), t('Every table is closed by row level security, and a second factor is enforced there too, not only on screen.', 'Chaque table est fermée par la sécurité au niveau des lignes, et le second facteur y est exigé aussi, pas seulement à l\'écran.')]] as [LucideIcon, string, string][]).map(([Icon, title, text], i) => (
            <Rise key={title} delay={i * 0.06} className="h-full"><article className="card card-live h-full p-6 sm:p-7"><span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep"><Icon size={22} /></span><h3 className="mt-5 text-xl">{title}</h3><p className="mt-2 text-soft">{text}</p></article></Rise>
          ))}
        </div>
        <Rise className="mt-8"><Link href={href(lang, '/security')} className="link">{t('How we protect your workspace', 'Comment nous protégeons votre espace')}</Link></Rise>
      </Section>

      {/* ------------------------------------------------------------ closing */}
      <section className="relative mx-auto max-w-7xl px-3 pt-10 sm:px-5">
        <div className="relative isolate overflow-hidden rounded-[36px] shadow-lift">
          <Parallax by={46} className="absolute inset-[-70px_0] -z-10"><Art name="world" w={640} h={266} className="h-[calc(100%+140px)] min-h-[640px] w-full object-cover" /></Parallax>
          <div className="flex min-h-[460px] items-center justify-center p-5 sm:min-h-[540px]">
            <div className="glass max-w-xl rounded-[32px] p-7 text-center sm:p-10">
              <h2 className="text-[clamp(2rem,5vw,3.4rem)]">{t('Bring your agent to the dojo.', 'Amenez votre agent au dojo.')}</h2>
              <p className="mt-3 text-lg text-ink/80">{t('Start in observation. Nothing is blocked until you say so.', 'Commencez en observation. Rien n\'est bloqué tant que vous ne l\'avez pas décidé.')}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href={href(lang, '/login')} className="btn btn-primary">{t('Create a workspace', 'Créer un espace')}<ArrowRight size={19} className="nudge" /></Link><Link href={href(lang, '/demo')} className="btn btn-quiet">{t('Try the demo', 'Essayer la démo')}</Link></div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
