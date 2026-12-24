export const LANGS = ['en', 'fr'] as const
export type Lang = (typeof LANGS)[number]
export type Bi = { en: string; fr: string }
export const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v)
/** English lives at the root, French under /fr. */
export const href = (lang: Lang, path: string) => (lang === 'fr' ? `/fr${path === '/' ? '' : path}` : path)
/** French punctuation never starts a line: its space does not break. */
const typo = (s: string) => s.replace(/ ([:;!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0')
/** Both languages are written side by side, where the text is used. */
export const tr = (lang: Lang) => (en: string, fr: string) => (lang === 'fr' ? typo(fr) : en)
export const pick = (lang: Lang, b: Bi | null | undefined) => (b ? (lang === 'fr' && b.fr ? typo(b.fr) : b[lang] || b.en) : '')
export const locale = (lang: Lang) => (lang === 'fr' ? 'fr-FR' : 'en-US')
export const LangParams = () => LANGS.map((lang) => ({ lang }))
