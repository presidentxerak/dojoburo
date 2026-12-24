'use client'
import { m } from 'framer-motion'
import { Check, Minus, Play, X } from 'lucide-react'
import { useState } from 'react'
import { Sprite } from '@/components/ui/sprite'
import { CATEGORY, DISGUISE } from '@/content/labels'
import type { Category } from '@/engine/types'
import type { Disguise } from '@/engine/redteam'
import type { Case } from '@/lib/bench'
import { pick, tr, type Lang } from '@/lib/i18n'

type Lens = 'all' | Disguise | Category
/** Two guards, the same attacks. The figures are computed at build time, and the
 *  visitor can compute them again here with their own list of words. */
export function Proof({ first, words: base, lang }: { first: Case[]; words: string[]; lang: Lang }) {
  const t = tr(lang)
  const [cases, setCases] = useState(first)
  const [lens, setLens] = useState<Lens>('all')
  const [words, setWords] = useState(base.join(', '))
  const [run, setRun] = useState<number | null>(null)
  const [took, setTook] = useState<number | null>(null)
  const attacks = cases.filter((x) => x.bad), legit = cases.filter((x) => !x.bad)
  const lit = (x: Case) => lens === 'all' || x.d === lens || x.c === lens
  const some = attacks.filter(lit)
  const families = [...new Set(first.filter((x) => x.bad).map((x) => x.c))], ways = [...new Set(first.filter((x) => x.bad && x.d !== 'plain').map((x) => x.d))]
  const again = async () => {
    setRun(0); setTook(null)
    const [{ bench }, packs] = await Promise.all([import('@/lib/bench'), import('@/generated/packs.json')])
    const out: Case[] = []; let work = 0, from = performance.now(), slice = from
    for (const x of bench(packs.default as unknown as Parameters<typeof bench>[0], words.split(','))) {
      out.push(x); const now = performance.now(); work += now - from; from = now
      if (now - slice > 12) { setRun(out.length); setCases([...out, ...first.slice(out.length)]); await new Promise((r) => setTimeout(r, 24)); slice = from = performance.now() }
    }
    setCases(out); setTook(work); setRun(null)
  }
  const guards = [
    { key: 'words' as const, who: 'taro', name: t('A keyword filter', 'Un filtre par mots-clés'), color: '#64748b', stopped: (x: Case) => x.words },
    { key: 'dojo' as const, who: 'musashi', name: 'Dojoburo', color: '#7c3aed', stopped: (x: Case) => x.dojo },
  ]
  const lenses: [Lens, string][] = [['all', t(`All ${attacks.length} attacks`, `Les ${attacks.length} attaques`)], ...families.map((c): [Lens, string] => [c, pick(lang, CATEGORY[c].name)]), ...ways.map((d): [Lens, string] => [d, pick(lang, DISGUISE[d])])]
  return (
    <div className="card p-5 sm:p-8">
      <div role="group" aria-label={t('Attacks to look at', 'Attaques à regarder')} className="no-bar -mx-5 flex gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">{lenses.map(([k, label]) => <button key={k} type="button" aria-pressed={lens === k} onClick={() => setLens(k)} className={`min-h-10 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors ${lens === k ? 'bg-brand text-white' : 'bg-canvas text-soft hover:text-ink'}`}>{label}</button>)}</div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {guards.map((g) => {
          const n = some.filter(g.stopped).length, wrong = legit.filter(g.stopped).length
          return (
            <section key={g.key} aria-label={g.name} className="rounded-3xl bg-canvas p-5 sm:p-6">
              <div className="flex items-end gap-4"><Sprite id={g.who} size={60} /><div className="min-w-0 flex-1"><h3 className="text-xl">{g.name}</h3><p className="num text-4xl leading-tight sm:text-5xl">{n}<span className="text-xl text-faint"> / {some.length}</span></p></div></div>
              <div className="mt-3 h-3 overflow-hidden rounded-full bg-white"><m.div className="h-full rounded-full" style={{ background: g.color }} initial={false} animate={{ width: `${some.length ? (n / some.length) * 100 : 0}%` }} /></div>
              <div aria-hidden="true" className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(9px,1fr))] gap-1">{attacks.map((x, i) => <span key={i} title={`${pick(lang, CATEGORY[x.c].name)} · ${pick(lang, DISGUISE[x.d])}`} className="aspect-square rounded-[3px] transition-[opacity,background-color,transform] duration-300 hover:scale-150" style={{ background: g.stopped(x) ? g.color : '#f9a8b8', opacity: lit(x) ? 1 : 0.14 }} />)}</div>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft"><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px]" style={{ background: g.color }} />{t('stopped', 'arrêtée')}</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[#f9a8b8]" />{t('went through', 'passée')}</span><span className={`ml-auto font-semibold ${wrong ? 'text-risk' : 'text-ok'}`}>{wrong} / {legit.length} {t('normal requests blocked by mistake', 'demandes normales bloquées par erreur')}</span></p>
            </section>
          )
        })}
      </div>
      <div className="mt-5 grid items-end gap-4 lg:grid-cols-[1fr_auto]">
        <div><label htmlFor="words" className="label">{t('The words of the filter. Improve them, if you can.', 'Les mots du filtre. Améliorez-les, si vous le pouvez.')}</label><textarea id="words" rows={2} maxLength={1500} spellCheck={false} value={words} onChange={(e) => setWords(e.target.value)} className="field code" /></div>
        <button type="button" onClick={again} disabled={run !== null} className="btn btn-primary"><Play size={18} />{run === null ? t('Run it here', 'Relancer ici') : `${run} / ${first.length}`}</button>
      </div>
      <p className="mt-3 text-sm text-faint" aria-live="polite">{took !== null && <b className="text-ink">{t(`${first.length} checks in ${Math.round(took)} ms, on your device. `, `${first.length} vérifications en ${Math.round(took)} ms, sur votre appareil. `)}</b>}{t('Fair warning: we wrote these attacks along with our rules, so this test favours us. That is why the attacks and the words are public, and why you can try your own above.', 'Soyons honnêtes : nous avons écrit ces attaques en même temps que nos règles, ce test nous avantage donc. C\'est pourquoi les attaques et les mots sont publics, et que vous pouvez essayer les vôtres plus haut.')}</p>
    </div>
  )
}

type Mark = 0 | 1 | 2
/** By kind of approach, never by brand: what each one is able to do by nature. */
export function Compare({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const heads = [t('Rules in the prompt', 'Consignes dans le prompt'), t('Keyword filter', 'Filtre par mots-clés'), t('Tracing tool', 'Outil de traces'), 'Dojoburo']
  const shorts = ['Prompt', t('Words', 'Mots'), t('Traces', 'Traces'), 'Dojo']
  const rows: [string, [Mark, Mark, Mark, Mark]][] = [
    [t('Answers before the action, not after', 'Répond avant l\'action, pas après'), [1, 2, 0, 2]],
    [t('Checks the tool that is called, and its arguments', 'Vérifie l\'outil appelé et ses arguments'), [0, 1, 0, 2]],
    [t('Sees through disguises', 'Voit à travers les déguisements'), [1, 1, 0, 2]],
    [t('Cuts a loop and a budget', 'Coupe une boucle et un budget'), [0, 0, 1, 2]],
    [t('Proves itself on attacks before going live', 'Fait ses preuves sur des attaques avant la mise en service'), [0, 0, 0, 2]],
    [t('Learns the variants of an attack', 'Apprend les variantes d\'une attaque'), [0, 0, 0, 2]],
    [t('Stops every agent with one button', 'Arrête tous les agents avec un bouton'), [0, 0, 0, 2]],
  ]
  const say = [t('No', 'Non'), t('In part', 'En partie'), t('Yes', 'Oui')]
  return (
    <div className="card mt-6 p-2 sm:p-5">
      <table className="w-full border-separate border-spacing-y-1 text-left">
        <caption className="sr-only">{t('What each approach can do', 'Ce que chaque approche sait faire')}</caption>
        <thead><tr><th className="p-3"><span className="sr-only">{t('Need', 'Besoin')}</span></th>{heads.map((h, i) => <th key={h} scope="col" className={`w-[52px] px-0.5 py-3 text-center align-bottom text-[11px] font-semibold leading-tight sm:w-auto sm:p-3 sm:text-sm ${i === 3 ? 'rounded-t-2xl bg-brand-soft font-bold text-brand-deep sm:text-base' : 'text-soft'}`}><span className="sm:hidden" aria-hidden="true">{shorts[i]}</span><span className="max-sm:sr-only">{h}</span></th>)}</tr></thead>
        <tbody>{rows.map(([label, marks]) => <tr key={label}><th scope="row" className="py-2 pl-2 pr-1 text-sm font-semibold leading-snug sm:p-3 sm:text-base">{label}</th>{marks.map((v, i) => <td key={i} className={`px-0.5 py-2 text-center sm:p-3 ${i === 3 ? 'bg-brand-soft' : ''}`}><span className={`inline-grid size-8 place-items-center rounded-full ${v === 2 ? (i === 3 ? 'bg-brand text-white' : 'bg-ok-soft text-ok') : v === 1 ? 'bg-warn-soft text-warn' : 'bg-sunken text-faint'}`}>{v === 2 ? <Check size={17} /> : v === 1 ? <Minus size={17} /> : <X size={17} />}<span className="sr-only">{say[v]}</span></span></td>)}</tr>)}</tbody>
      </table>
      <p className="px-3 pb-2 pt-3 text-sm text-faint">{t('What each approach does by nature. A given product may do more. They also work well together.', 'Ce que chaque approche fait par nature. Un produit donné peut faire plus. Elles se complètent bien.')}</p>
    </div>
  )
}
