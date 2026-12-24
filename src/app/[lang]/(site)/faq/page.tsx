import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { JsonLd } from '@/components/ui/json-ld'
import { Sprite } from '@/components/ui/sprite'
import { PageHead } from '@/components/site/section'
import { FAQ } from '@/content/faq'
import { href, pick, tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/faq', t('Questions about AI agent security', 'Questions sur la sécurité des agents IA'), t('What Dojoburo stops, what it does not, how it adapts to new attacks, and what it stores.', 'Ce que Dojoburo arrête, ce qu\'il n\'arrête pas, comment il s\'adapte aux nouvelles attaques et ce qu\'il conserve.'))
}
export default async function Faq({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: pick(lang, f.q), acceptedAnswer: { '@type': 'Answer', text: pick(lang, f.a) } })) }} />
      <JsonLd data={breadcrumbs(lang, [['FAQ', '/faq']])} />
      <PageHead title={t('Straight answers.', 'Des réponses franches.')} lead={t('Including about what Dojoburo cannot do.', 'Y compris sur ce que Dojoburo ne sait pas faire.')} />
      <div className="mx-auto grid max-w-6xl gap-8 px-5 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          {FAQ.map((f, i) => (
            <details key={f.q.en} open={i === 0} className="card group">
              <summary className="flex min-h-16 list-none items-center justify-between gap-4 rounded-[28px] px-6 py-4 text-lg font-bold [&::-webkit-details-marker]:hidden"><h2 className="text-lg font-bold leading-snug tracking-tight sm:text-xl">{pick(lang, f.q)}</h2><span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-deep transition-transform duration-300 group-open:rotate-45"><Plus size={19} /></span></summary>
              <p className="max-w-3xl px-6 pb-6 text-soft">{pick(lang, f.a)}</p>
            </details>
          ))}
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start"><div className="card p-6"><Sprite id="sora" size={84} /><p className="mt-4 font-semibold">{t('Something else? The documentation shows every request and every answer.', 'Autre chose ? La documentation montre chaque requête et chaque réponse.')}</p><Link href={href(lang, '/docs')} className="link mt-3 inline-block">Documentation</Link></div></aside>
      </div>
    </>
  )
}
