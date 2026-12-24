import type { Metadata } from 'next'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { JsonLd } from '@/components/ui/json-ld'
import { Rise } from '@/components/ui/motion'
import { Sprite } from '@/components/ui/sprite'
import { PageHead } from '@/components/site/section'
import { PLANS } from '@/content/plans'
import { CONTACT_EMAIL } from '@/lib/env'
import { href, locale, pick, tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/pricing', t('Pricing', 'Tarifs'), t('Free for three agents, with every threat pack, the red team and the kill switch. More volume on request.', 'Gratuit pour trois agents, avec tous les packs de menaces, la red team et le coupe-circuit. Plus de volume sur demande.'))
}
export default async function Pricing({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  const n = (v: number) => v.toLocaleString(locale(lang))
  const common = [t('Every threat pack, and your own', 'Tous les packs de menaces, et les vôtres'), t('Red team in the dojo', 'Red team dans le dojo'), t('Runtime guard and immune memory', 'Runtime Guard et mémoire immunitaire'), t('Cost ceilings and kill switch', 'Plafonds de coûts et coupe-circuit')]
  return (
    <>
      <JsonLd data={breadcrumbs(lang, [[t('Pricing', 'Tarifs'), '/pricing']])} />
      <PageHead title={t('Security is not an option.', 'La sécurité n\'est pas une option.')} lead={t('Every plan has every protection. Only the volume changes.', 'Chaque formule contient toutes les protections. Seul le volume change.')} />
      <div className="mx-auto grid max-w-6xl gap-6 px-5 lg:grid-cols-3">
        {PLANS.map((p, i) => (
          <Rise key={p.id} delay={i * 0.06} className="h-full">
            <section className={`card card-live flex h-full flex-col p-7 ${p.id === 'community' ? 'ring-4 ring-brand/15' : ''}`}>
              <div className="flex items-end justify-between"><h2 className="text-3xl">{pick(lang, p.name)}</h2><Sprite id={p.crew} size={64} className="hop" /></div>
              <p className="mt-3 text-soft">{pick(lang, p.who)}</p>
              <p className="mt-6 text-4xl font-black tracking-tight">{pick(lang, p.price)}</p><p className="text-faint">{pick(lang, p.note)}</p>
              <dl className="mt-6 space-y-2 rounded-3xl bg-canvas p-5">
                {p.id === 'enterprise' ? <div><dt className="font-semibold">{t('Agents, checks, members and retention to measure', 'Agents, vérifications, membres et rétention sur mesure')}</dt></div> : ([[t('Agents', 'Agents'), n(p.agents)], [t('Checks per month', 'Vérifications par mois'), n(p.checks)], [t('Members', 'Membres'), n(p.members)], [t('Traces kept', 'Traces conservées'), t(`${p.retention} days`, `${p.retention} jours`)]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="num">{v}</dd></div>)}
              </dl>
              <ul className="mt-6 space-y-2">{common.map((x) => <li key={x} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
              <div className="mt-auto pt-7">{p.id === 'community' ? <Link href={href(lang, '/login')} className="btn btn-primary w-full">{t('Start free', 'Commencer gratuitement')}</Link> : CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}?subject=Dojoburo%20${p.id}`} className="btn btn-quiet w-full">{t('Write to us', 'Nous écrire')}</a> : <Link href={href(lang, '/login')} className="btn btn-quiet w-full">{t('Start with Community', 'Commencer avec Communauté')}</Link>}</div>
            </section>
          </Rise>
        ))}
      </div>
    </>
  )
}
