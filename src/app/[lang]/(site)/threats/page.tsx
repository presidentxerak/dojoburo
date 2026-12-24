import type { Metadata } from 'next'
import { Catalog } from '@/components/site/catalog'
import { PageHead } from '@/components/site/section'
import { JsonLd } from '@/components/ui/json-ld'
import { publicPacks } from '@/lib/catalog'
import { pick, tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta, url } from '@/lib/seo'

export const revalidate = 3600
type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/threats', t('Threat packs for AI agents', 'Packs de menaces pour agents IA'), t('Open, versioned detection packs for AI agents: prompt injection, MCP tool abuse, data exfiltration and cost loops, mapped to OWASP and the EU AI Act.', 'Des packs de détection ouverts et versionnés pour agents IA : prompt injection, abus d\'outils MCP, exfiltration de données et boucles de coûts, reliés à l\'OWASP et au règlement européen sur l\'IA.'))
}
export default async function Threats({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  const packs = await publicPacks()
  return (
    <>
      <JsonLd data={breadcrumbs(lang, [[t('Threat packs', 'Packs de menaces'), '/threats']])} />
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Threat packs', 'Packs de menaces'), itemListElement: packs.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: pick(lang, p.name), url: url(lang, `/threats/${p.slug}`) })) }} />
      <PageHead title={t('Threat packs', 'Packs de menaces')} lead={t('Each pack is a file you can read, test and replace. New versions reach your workspace without a deployment.', 'Chaque pack est un fichier que vous pouvez lire, tester et remplacer. Les nouvelles versions arrivent dans votre espace sans déploiement.')} />
      <Catalog packs={packs} lang={lang} />
    </>
  )
}
