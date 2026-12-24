import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/ui/logo'
import { LangSwitch } from '@/components/ui/lang-switch'
import { Sprite } from '@/components/ui/sprite'
import { href, type Lang } from '@/lib/i18n'

export const AuthCard = ({ lang, who, title, lead, children }: { lang: Lang; who: string; title: string; lead: string; children: ReactNode }) => (
  <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-gradient-to-b from-[#cbe6ff] to-canvas">
    <div className="pixel absolute inset-x-0 bottom-0 -z-10 h-44 bg-[url(/art/hills-mid.png)] bg-[length:auto_100%] bg-repeat-x" aria-hidden="true" /><div className="pixel absolute inset-x-0 bottom-0 -z-10 h-24 bg-[url(/art/hills-near.png)] bg-[length:auto_100%] bg-repeat-x" aria-hidden="true" />
    <header className="flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] sm:p-6"><Link href={href(lang, '/')} className="flex items-center gap-2 text-lg font-black tracking-tight" aria-label={lang === 'fr' ? 'Dojoburo, accueil' : 'Dojoburo, home'}><Logo size={34} className="text-brand" />dojoburo</Link><LangSwitch lang={lang} /></header>
    <main id="main" className="grid flex-1 place-items-center px-4 pb-24 pt-4"><div className="w-full max-w-md"><div className="relative z-10 -mb-3 ml-7"><Sprite id={who} size={84} /></div><div className="card p-7 shadow-lift sm:p-9"><h1 className="text-4xl">{title}</h1><p className="mt-2 text-soft">{lead}</p><div className="mt-6">{children}</div></div></div></main>
  </div>
)
