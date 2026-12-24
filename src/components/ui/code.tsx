'use client'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { Lang } from '@/lib/i18n'

export function CopyButton({ text, lang, className = '' }: { text: string; lang: Lang; className?: string }) {
  const [done, setDone] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600) } catch { /* the text stays selectable */ } }
  return <button type="button" onClick={copy} aria-label={lang === 'fr' ? 'Copier' : 'Copy'} className={`grid size-10 place-items-center rounded-xl transition-all active:scale-90 ${className}`}>{done ? <Check size={18} className="text-ok" /> : <Copy size={18} />}<span className="sr-only" aria-live="polite">{done ? (lang === 'fr' ? 'Copié' : 'Copied') : ''}</span></button>
}
export function CodeBlock({ code, title, lang }: { code: string; title: string; lang: Lang }) {
  return (
    <figure className="overflow-hidden rounded-[28px] bg-[#191230] text-[#e9e3fb] shadow-lift">
      <figcaption className="flex items-center justify-between pl-5 pr-2 pt-2 text-sm font-semibold text-[#b7abd6]">{title}<CopyButton text={code} lang={lang} className="text-[#b7abd6] hover:bg-white/10 hover:text-white" /></figcaption>
      <pre tabIndex={0} className="code overflow-x-auto px-5 pb-5 pt-1"><code>{code}</code></pre>
    </figure>
  )
}
