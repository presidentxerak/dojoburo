'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, m } from 'framer-motion'
import { ArrowRight, Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Logo } from '@/components/ui/logo'
import { InstallButton } from '@/components/ui/install-button'
import { LangSwitch } from '@/components/ui/lang-switch'
import { href, tr, type Lang } from '@/lib/i18n'

export function Header({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const path = usePathname().replace(/^\/(fr|en)(?=\/|$)/, '') || '/'
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(path)
  if (seen !== path) { setSeen(path); setOpen(false) }
  const links = [
    ['/threats', t('Threat packs', 'Packs de menaces')], ['/docs', t('Docs', 'Docs')], ['/pricing', t('Pricing', 'Tarifs')], ['/faq', 'FAQ'],
  ] as const
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [open])
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-5">
      <div className="glass mx-auto flex max-w-6xl items-center gap-2 rounded-full p-2 pl-3">
        <Link href={href(lang, '/')} className="flex items-center gap-2 rounded-full py-1 pr-2" aria-label={t('Dojoburo, home', 'Dojoburo, accueil')}>
          <Logo size={34} className="text-brand" /><span className="text-lg font-black tracking-tight">dojoburo</span>
        </Link>
        <nav className="mx-auto hidden items-center lg:flex" aria-label={t('Main', 'Principale')}>
          {links.map(([to, label]) => {
            const on = path === to || path.startsWith(`${to}/`)
            return (
              <Link key={to} href={href(lang, to)} aria-current={on ? 'page' : undefined} className={`relative rounded-full px-4 py-2.5 font-semibold transition-colors ${on ? 'text-brand-deep' : 'text-soft hover:text-ink'}`}>
                {on && <m.span layoutId="site-nav" className="absolute inset-0 -z-10 rounded-full bg-brand-soft" />}{label}
              </Link>
            )
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          <span className="hidden sm:block"><LangSwitch lang={lang} /></span>
          <InstallButton lang={lang} tone="soft" className="hidden md:block" />
          <Link href={href(lang, '/login')} className="btn btn-ghost btn-sm hidden md:inline-flex">{t('Sign in', 'Connexion')}</Link>
          <Link href={href(lang, '/demo')} className="btn btn-primary btn-sm">{t('Live demo', 'Démo')}<ArrowRight size={17} className="nudge hidden sm:block" /></Link>
          <button type="button" className="btn btn-ghost btn-sm !px-2.5 lg:hidden" aria-expanded={open} aria-controls="site-menu" aria-label={open ? t('Close the menu', 'Fermer le menu') : t('Open the menu', 'Ouvrir le menu')} onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <>
            <m.div key="veil" className="fixed inset-0 -z-10 bg-ink/20 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <m.nav key="menu" id="site-menu" aria-label={t('Main', 'Principale')} className="card mx-auto mt-2 max-w-6xl p-3 lg:hidden" initial={{ opacity: 0, y: -14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.98 }}>
              {links.map(([to, label]) => <Link key={to} href={href(lang, to)} className="flex min-h-14 items-center justify-between rounded-2xl px-4 text-lg font-bold active:bg-brand-soft">{label}<ArrowRight size={18} className="text-faint" /></Link>)}
              <InstallButton lang={lang} className="mt-2 px-2 pb-1" />
              <div className="mt-2 flex items-center justify-between gap-2 px-2 pb-1"><LangSwitch lang={lang} /><Link href={href(lang, '/login')} className="btn btn-quiet btn-sm">{t('Sign in', 'Connexion')}</Link></div>
            </m.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  )
}
