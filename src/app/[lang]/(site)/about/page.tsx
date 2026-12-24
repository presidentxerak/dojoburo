import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BookOpenText, FlaskConical, Hand, Scale, type LucideIcon } from 'lucide-react'
import { PageHead, Section } from '@/components/site/section'
import { JsonLd } from '@/components/ui/json-ld'
import { Parallax, Rise } from '@/components/ui/motion'
import { Sprite } from '@/components/ui/sprite'
import { CREW } from '@/content/crew'
import { Scene } from '@/game/scene'
import { bench } from '@/lib/bench'
import { publicPacks } from '@/lib/catalog'
import { CONTACT_EMAIL } from '@/lib/env'
import { href, pick, tr, type Bi, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta, organization, url } from '@/lib/seo'

export const revalidate = 3600
type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/about', t('About Dojoburo', 'À propos de Dojoburo'), t('Why Dojoburo exists, what it believes in, and what it does not claim.', 'Pourquoi Dojoburo existe, ce en quoi il croit, et ce qu\'il ne prétend pas.'))
}

const FIGHTERS: { id: string; name: string; role: Bi }[] = [
  { id: 'musashi', name: 'Musashi', role: { en: 'Samurai, at the front', fr: 'Samouraï, en première ligne' } }, { id: 'tomoe', name: 'Tomoe', role: { en: 'Samurai, at the gate', fr: 'Samouraï, à la porte' } },
  { id: 'kage', name: 'Kage', role: { en: 'Ninja of the night', fr: 'Ninja de la nuit' } }, { id: 'yuki', name: 'Yuki', role: { en: 'Ninja of the snow', fr: 'Ninja des neiges' } },
]

export default async function About({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  const packs = await publicPacks()
  const cases = [...bench(packs)], attacks = cases.filter((x) => x.bad)
  const figures: [string, string][] = [
    [String(packs.length), t('open threat packs', 'packs de menaces ouverts')], [String(packs.reduce((n, p) => n + p.rule_definition.rules.length, 0)), t('rules anyone can read', 'règles que tout le monde peut lire')],
    [`${attacks.filter((x) => x.dojo).length} / ${attacks.length}`, t('of our own attacks contained', 'de nos propres attaques contenues')], [`${cases.filter((x) => !x.bad && x.dojo).length} / ${cases.length - attacks.length}`, t('legitimate cases blocked', 'cas légitimes bloqués')],
  ]
  const beliefs: [LucideIcon, string, string][] = [
    [BookOpenText, t('Readable', 'Lisible'), t('A protection you cannot read asks for blind trust. Our packs are plain files, with their rules and their tests.', 'Une protection illisible demande une confiance aveugle. Nos packs sont de simples fichiers, avec leurs règles et leurs tests.')],
    [FlaskConical, t('Proven first', 'Prouvée d\'abord'), t('No pack blocks before it has passed its tests. What you try in the dojo is what runs in production.', 'Aucun pack ne bloque avant d\'avoir réussi ses tests. Ce que vous essayez dans le dojo est ce qui tourne en production.')],
    [Hand, t('You decide', 'Vous décidez'), t('Observe, activate, switch off, stop everything: the last word belongs to a person.', 'Observer, activer, éteindre, tout arrêter : le dernier mot revient à une personne.')],
    [Scale, t('Honest', 'Honnête'), t('We publish our score with its misses. No filter stops everything, and we say so.', 'Nous publions notre score avec ses ratés. Aucun filtre n\'arrête tout, et nous le disons.')],
  ]
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@graph': [organization, { '@type': 'AboutPage', url: url(lang, '/about'), inLanguage: lang, about: { '@id': organization['@id'] } }] }} />
      <JsonLd data={breadcrumbs(lang, [[t('About', 'À propos'), '/about']])} />
      <PageHead title={t('Agents deserve a dojo.', 'Les agents méritent un dojo.')} lead={t('A place to train, to be tested and to be protected, before and during their work.', 'Un lieu pour s\'entraîner, être mis à l\'épreuve et être protégé, avant et pendant leur travail.')} />
      <div className="mx-auto max-w-6xl px-5"><Scene name="tour-end" place="sunset" params={{ fr: lang === 'fr' }} className="card h-60 sm:h-96" /></div>

      <Section id="why" title={t('Why we exist.', 'Pourquoi nous existons.')}>
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
          <div className="space-y-5 text-lg text-soft sm:text-xl">
            <p>{t('An AI agent no longer only answers. It reads your emails, runs commands and spends your money. One hidden sentence is enough to turn it against you.', 'Un agent IA ne fait plus que répondre. Il lit vos e-mails, lance des commandes et dépense votre argent. Une seule phrase cachée suffit à le retourner contre vous.')}</p>
            <p>{t('Dojoburo stands between the agent and its actions. It tests, it contains, it adapts.', 'Dojoburo se place entre l\'agent et ses actions. Il teste, il contient, il s\'adapte.')}</p>
            <p className="font-bold text-ink">{t('Our goal: that a developer can let an agent work, and sleep.', 'Notre but : qu\'un développeur puisse laisser travailler un agent, et dormir.')}</p>
          </div>
          <Parallax by={22}><div className="card p-6 sm:p-8"><Sprite id="sora" size={72} /><h3 className="mt-4 text-2xl">{t('Why a dojo?', 'Pourquoi un dojo ?')}</h3><p className="mt-2 text-soft">{t('In a dojo, you take blows from a partner so that you do not take them outside. Your agent does the same with Rio.', 'Dans un dojo, on reçoit les coups d\'un partenaire pour ne pas les recevoir dehors. Votre agent fait de même avec Rio.')}</p></div></Parallax>
        </div>
      </Section>

      <Section id="beliefs" title={t('What we believe in.', 'Ce en quoi nous croyons.')}>
        <ul className="grid gap-5 sm:grid-cols-2">{beliefs.map(([Icon, title, text], i) => <li key={title}><Rise delay={(i % 2) * 0.06} className="h-full"><article className="card card-live h-full p-6 sm:p-8"><span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-deep"><Icon size={22} /></span><h3 className="mt-5 text-2xl">{title}</h3><p className="mt-2 text-soft">{text}</p></article></Rise></li>)}</ul>
        <Rise className="mt-5"><dl className="card grid grid-cols-2 gap-x-4 gap-y-7 p-6 sm:p-9 lg:grid-cols-4">{figures.map(([n, label]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="mt-1 text-sm text-soft">{label}</dt><dd className="num text-3xl sm:text-4xl">{n}</dd></div>)}</dl></Rise>
        <p className="mt-4 text-sm text-faint">{t('Computed again at every release.', 'Recalculé à chaque version.')} <Link href={href(lang, '/#proof')} className="link">{t('See the test', 'Voir le test')}</Link></p>
      </Section>

      <Section id="crew" title={t('Who lives here.', 'Qui habite ici.')} lead={t('Fourteen characters, drawn pixel by pixel by our own code.', 'Quatorze personnages, dessinés pixel par pixel par notre propre code.')}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">{[...CREW, ...FIGHTERS].map((c) => <li key={c.id}><article className="card card-live flex h-full flex-col items-center p-4 text-center sm:p-5"><Sprite id={c.id} size={64} className="hop" /><h3 className="mt-3 text-lg">{c.name}</h3><p className="text-sm text-soft">{pick(lang, c.role)}</p></article></li>)}
          <li><Link href={href(lang, '/login')} className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-[28px] bg-brand-soft p-4 text-center font-bold text-brand-deep transition-transform active:scale-95">{t('And your agent', 'Et votre agent')}<ArrowRight size={20} /></Link></li></ul>
      </Section>

      <Section id="claims" title={t('What we do not claim.', 'Ce que nous ne prétendons pas.')}>
        <div className="card p-6 sm:p-9"><p className="max-w-3xl text-lg text-soft">{t('Dojoburo is young. It holds no certification, and no external audit has been carried out yet. A pack stops known patterns, not everything: keep ceilings, a kill switch and a human for what matters.', 'Dojoburo est jeune. Il n\'a aucune certification, et aucun audit externe n\'a encore été réalisé. Un pack arrête des schémas connus, pas tout : gardez des plafonds, un coupe-circuit et un humain pour ce qui compte.')}</p>
          <div className="mt-6 flex flex-wrap gap-3"><Link href={href(lang, '/demo')} className="btn btn-primary">{t('Try the demo', 'Essayer la démo')}<ArrowRight size={18} className="nudge" /></Link><Link href={href(lang, '/security')} className="btn btn-quiet">{t('Our security', 'Notre sécurité')}</Link>{CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="btn btn-quiet">{t('Write to us', 'Nous écrire')}</a>}</div></div>
      </Section>
    </>
  )
}
