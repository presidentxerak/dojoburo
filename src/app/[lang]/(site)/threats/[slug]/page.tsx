import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, ShieldCheck, ShieldX } from 'lucide-react'
import { stringify } from 'yaml'
import { CodeBlock } from '@/components/ui/code'
import { JsonLd } from '@/components/ui/json-ld'
import { Art, Sprite } from '@/components/ui/sprite'
import { ACTION, CATEGORY, SEVERITY, STAGE } from '@/content/labels'
import { OWASP, AI_ACT } from '@/content/mappings'
import { publicPacks } from '@/lib/catalog'
import { href, pick, tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta } from '@/lib/seo'

export const revalidate = 3600
type Props = { params: Promise<{ lang: Lang; slug: string }> }
export async function generateStaticParams() { return (await publicPacks()).map((p) => ({ slug: p.slug })) }
const get = async (slug: string) => (await publicPacks()).find((p) => p.slug === slug)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params
  const p = await get(slug)
  return p ? meta(lang, `/threats/${slug}`, pick(lang, p.name), pick(lang, p.description)) : {}
}

export default async function Pack({ params }: Props) {
  const { lang, slug } = await params
  const t = tr(lang)
  const p = await get(slug)
  if (!p) notFound()
  const c = CATEGORY[p.category]
  const { rules, tests } = p.rule_definition
  return (
    <div className="mx-auto max-w-6xl px-5 pt-28 sm:pt-36">
      <JsonLd data={breadcrumbs(lang, [[t('Threat packs', 'Packs de menaces'), '/threats'], [pick(lang, p.name), `/threats/${slug}`]])} />
      <Link href={href(lang, '/threats')} className="btn btn-ghost btn-sm -ml-3"><ArrowLeft size={18} />{t('All packs', 'Tous les packs')}</Link>
      <header className="card mt-4 overflow-hidden">
        <div className="relative max-h-56 overflow-hidden" aria-hidden="true"><Art name={c.room} w={160} h={64} className="h-auto w-full" priority /></div>
        <div className="relative p-6 sm:p-10">
          <Sprite id={c.crew} size={84} className="!absolute -top-24 right-8 sm:right-14" />
          <div className="flex flex-wrap gap-2"><span className="chip chip-brand">{pick(lang, c.name)}</span><span className={`chip ${SEVERITY[p.severity].chip}`}>{t('Severity: ', 'Gravité : ')}{pick(lang, SEVERITY[p.severity].name).toLowerCase()}</span><span className="chip">v{p.version}</span></div>
          <h1 className="mt-4 text-[clamp(2.2rem,6vw,4rem)]">{pick(lang, p.name)}</h1>
          <p className="mt-4 max-w-2xl text-lg text-soft">{pick(lang, p.description)}</p>
          <p className="mt-4 font-semibold">{t('Recommended response: ', 'Réponse recommandée : ')}{pick(lang, ACTION[p.recommended_action].name).toLowerCase()}</p>
          <div className="mt-6 flex flex-wrap gap-3"><Link href={href(lang, '/demo/dojo')} className="btn btn-primary">{t('Test it in the demo', 'Le tester dans la démo')}<ArrowRight size={18} className="nudge" /></Link></div>
        </div>
      </header>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-10">
          <section><h2 className="text-3xl">{t('What it looks for', 'Ce qu\'il cherche')}</h2>
            <ul className="mt-5 space-y-3">{rules.map((r) => <li key={r.id} className="card p-5"><p className="flex flex-wrap items-center gap-2"><span className="chip chip-brand">{r.id}</span><b>{pick(lang, r.title)}</b></p><p className="mt-1 text-sm text-soft">{r.stages.map((s) => pick(lang, STAGE[s])).join(', ')}</p></li>)}</ul></section>
          <section><h2 className="text-3xl">{t('How it is tested', 'Comment il est testé')}</h2>
            <p className="mt-3 text-soft">{t('The pack is refused if it misses one of its attacks, or if it blocks one of its legitimate cases.', 'Le pack est refusé s\'il manque l\'une de ses attaques, ou s\'il bloque l\'un de ses cas légitimes.')}</p>
            <ul className="mt-5 space-y-2">{tests.map((x) => <li key={x.id} className="flex gap-3 rounded-2xl bg-white p-4 shadow-card">{x.expect === 'contain' ? <ShieldX size={20} className="mt-0.5 shrink-0 text-risk" aria-label={t('must be contained', 'doit être contenu')} /> : <ShieldCheck size={20} className="mt-0.5 shrink-0 text-ok" aria-label={t('must pass', 'doit passer')} />}<span className="code min-w-0 break-words text-soft">{x.tool ? `${x.tool.name}(${x.tool.args ?? ''})` : x.content}</span></li>)}</ul></section>
        </div>
        <aside className="min-w-0 space-y-6">
          <section className="card p-6"><h2 className="text-xl font-bold tracking-tight">{t('Mappings', 'Correspondances')}</h2>
            <ul className="mt-4 space-y-3">{p.mapping_owasp.map((x) => <li key={x}><b>{x}</b><br /><span className="text-soft">{OWASP[x] ?? 'OWASP'}</span></li>)}{p.mapping_eu_ai_act.map((x) => <li key={x}><b>{t('EU AI Act', 'Règlement IA (UE)')}, {x}</b><br /><span className="text-soft">{pick(lang, AI_ACT[x])}</span></li>)}</ul>
            <p className="mt-5 text-sm text-faint">{t('A mapping helps you document your controls. It is not a certificate of compliance.', 'Une correspondance aide à documenter vos contrôles. Ce n\'est pas un certificat de conformité.')}</p></section>
          <CodeBlock lang={lang} title={`${p.slug}.yaml`} code={stringify({ slug: p.slug, version: p.version, category: p.category, severity: p.severity, recommended_action: p.recommended_action, rules: rules.slice(0, 1) }, { lineWidth: 64 }) + '# ...'} />
        </aside>
      </div>
    </div>
  )
}
