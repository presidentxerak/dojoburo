import { Sprite } from '@/components/ui/sprite'
import type { Lang } from '@/lib/i18n'
export const Splash = ({ lang, title }: { lang: Lang; title: string }) => (
  <main id="main" className="grid min-h-dvh place-items-center p-6 text-center"><div><Sprite id="rin" size={92} /><h1 className="mt-5 text-3xl">{title}</h1><p className="mt-2 text-soft" role="status">{lang === 'fr' ? 'Rin ouvre la porte…' : 'Rin is opening the gate…'}</p></div></main>
)
