'use client'
import { m } from 'framer-motion'
import { Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { CATEGORY } from '@/content/labels'
import type { Category, ThreatPack } from '@/engine/types'
import { pick, tr, type Lang } from '@/lib/i18n'
import { PackCard } from './pack-card'

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Catalog({ packs, lang }: { packs: ThreatPack[]; lang: Lang }) {
  const t = tr(lang)
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [query, setQuery] = useState('')
  const q = useDeferredValue(fold(query.trim()))
  const present = [...new Set(packs.map((p) => p.category))]
  const index = useMemo(() => new Map(packs.map((p) => [p.slug, fold([p.name[lang], p.description[lang], p.slug, ...p.mapping_owasp, ...p.mapping_eu_ai_act, ...p.rule_definition.rules.map((r) => r.title[lang])].join(' '))])), [packs, lang])
  const shown = packs.filter((p) => (category === 'all' || p.category === category) && index.get(p.slug)!.includes(q))
  return (
    <div className="mx-auto max-w-6xl px-5">
      <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="no-bar -mx-5 flex gap-1 overflow-x-auto px-5 lg:mx-0 lg:rounded-full lg:bg-white lg:p-1.5 lg:shadow-card" role="group" aria-label={t('Family of threats', 'Famille de menaces')}>
          {(['all', ...present] as const).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={`relative isolate min-h-11 whitespace-nowrap rounded-full px-4 font-semibold transition-colors ${category === c ? 'text-brand-deep' : 'text-soft hover:text-ink'}`}>
              {category === c && <m.span layoutId="category" className="absolute inset-0 -z-10 rounded-full bg-brand-soft" />}{c === 'all' ? t('All', 'Tous') : pick(lang, CATEGORY[c].name)}
            </button>
          ))}
        </div>
        <label className="relative lg:ml-auto lg:w-72"><span className="sr-only">{t('Search a pack', 'Chercher un pack')}</span><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('OWASP, secret, loop…', 'OWASP, secret, boucle…')} className="field !rounded-full !bg-white !pl-11 shadow-card" /></label>
      </div>
      {shown.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((p) => <li key={p.slug}><PackCard pack={p} lang={lang} as="h2" /></li>)}</ul>
      ) : (
        <div className="card flex flex-col items-center p-10 text-center"><Sprite id="emi" size={72} /><p className="mt-4 text-xl font-bold">{t('No pack matches this search.', 'Aucun pack ne correspond à cette recherche.')}</p><button type="button" className="btn btn-quiet btn-sm mt-4" onClick={() => { setQuery(''); setCategory('all') }}>{t('Show all packs', 'Afficher tous les packs')}</button></div>
      )}
    </div>
  )
}
