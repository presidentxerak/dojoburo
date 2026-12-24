import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Art } from '@/components/ui/sprite'
import { ACTION, CATEGORY, SEVERITY } from '@/content/labels'
import { href, pick, tr, type Lang } from '@/lib/i18n'
import type { ThreatPack } from '@/engine/types'

export function PackCard({ pack, lang, as: H = 'h3' }: { pack: ThreatPack; lang: Lang; as?: 'h2' | 'h3' }) {
  const t = tr(lang)
  const c = CATEGORY[pack.category]
  return (
    <article className="card card-live flex h-full flex-col p-6">
      <div className="flex items-start justify-between gap-3">
        <Art name={`temple-${c.temple}`} w={40} h={44} className="hop h-16 w-auto" />
        <span className={`chip ${SEVERITY[pack.severity].chip}`}>{pick(lang, SEVERITY[pack.severity].name)}</span>
      </div>
      <H className="mt-4 text-xl font-bold leading-tight tracking-tight">
        <Link href={href(lang, `/threats/${pack.slug}`)} className="after:absolute after:inset-0 after:rounded-[28px]">{pick(lang, pack.name)}</Link>
      </H>
      <p className="mt-2 text-soft">{pick(lang, pack.description)}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm text-faint">
        <span>{pick(lang, c.name)} · {pack.rule_definition.rules.length} {t('rules', 'règles')} · v{pack.version}</span>
        <span className="inline-flex items-center gap-1 font-bold text-brand-deep">{pack.recommended_action === 'pause' ? 'Pause' : pick(lang, ACTION[pack.recommended_action].name)}<ArrowRight size={16} /></span>
      </div>
    </article>
  )
}
