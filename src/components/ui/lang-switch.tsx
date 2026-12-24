'use client'
import { usePathname } from 'next/navigation'
import type { Lang } from '@/lib/i18n'

/** Plain links: the address says the language, search engines and people agree. */
export function LangSwitch({ lang }: { lang: Lang }) {
  const path = usePathname().replace(/^\/(fr|en)(?=\/|$)/, '') || '/'
  const to = { en: path, fr: `/fr${path === '/' ? '' : path}` }
  return (
    <span className="inline-flex rounded-full bg-sunken p-1 text-sm font-bold" role="group" aria-label={lang === 'fr' ? 'Langue' : 'Language'}>
      {(['en', 'fr'] as const).map((l) => (
        // A full load: the language is an attribute of the whole document.
        <a key={l} href={to[l]} hrefLang={l} lang={l} aria-current={l === lang ? 'true' : undefined} aria-label={l === 'en' ? 'English' : 'Français'}
          onClick={() => { document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}` }}
          className={`grid min-h-8 min-w-10 place-items-center rounded-full px-2 transition-all ${l === lang ? 'bg-white text-brand-deep shadow-card' : 'text-soft hover:text-ink'}`}>{l.toUpperCase()}</a>
      ))}
    </span>
  )
}
