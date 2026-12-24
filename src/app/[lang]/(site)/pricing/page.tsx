import type { Metadata } from 'next'
import { PriceCards } from '@/components/site/price-cards'
import { PageHead } from '@/components/site/section'
import { JsonLd } from '@/components/ui/json-ld'
import { PLANS } from '@/content/plans'
import { hasBilling } from '@/lib/billing'
import { CONTACT_EMAIL } from '@/lib/env'
import { pick, tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta, NAME, url } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/pricing', t('Pricing', 'Tarifs'), t('Free for a first agent. Solopreneur from €19, small business from €99, large company from €499 a month. Every protection in every plan.', 'Gratuit pour un premier agent. Solopreneur dès 19 €, petite entreprise dès 99 €, grande entreprise dès 499 € par mois. Toutes les protections dans chaque formule.'))
}
export default async function Pricing({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <JsonLd data={breadcrumbs(lang, [[t('Pricing', 'Tarifs'), '/pricing']])} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Product', name: NAME, description: t('Firewall for AI agents', 'Pare-feu pour agents IA'), offers: PLANS.map((p) => ({ '@type': 'Offer', name: pick(lang, p.name), url: url(lang, '/pricing'), price: String(p.month), priceCurrency: 'EUR' })) }} />
      <PageHead title={t('Security is not an option.', 'La sécurité n\'est pas une option.')} lead={t('Every plan has every protection. Only the volume changes.', 'Chaque formule contient toutes les protections. Seul le volume change.')} />
      <PriceCards lang={lang} open={hasBilling()} contact={CONTACT_EMAIL} />
    </>
  )
}
