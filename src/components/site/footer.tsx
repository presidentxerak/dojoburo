import Link from 'next/link'
import { Art, Sprite } from '@/components/ui/sprite'
import { InstallButton } from '@/components/ui/install-button'
import { Logo } from '@/components/ui/logo'
import { href, tr, type Lang } from '@/lib/i18n'
import { TRAP } from '@/lib/shield'

export function Footer({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const groups: [string, [string, string][]][] = [
    [t('Product', 'Produit'), [['/demo', t('Live demo', 'Démo en direct')], ['/threats', t('Threat packs', 'Packs de menaces')], ['/pricing', t('Pricing', 'Tarifs')]]],
    [t('Developers', 'Développeurs'), [['/docs', 'Documentation'], ['/docs#check', 'API /check'], ['/docs#packs', t('Write a pack', 'Écrire un pack')]]],
    [t('Trust', 'Confiance'), [['/about', t('About', 'À propos')], ['/security', t('Security', 'Sécurité')], ['/privacy', t('Privacy', 'Confidentialité')], ['/terms', t('Terms', 'Conditions')], ['/legal', t('Legal notice', 'Mentions légales')], ['/faq', 'FAQ']]],
  ]
  return (
    <footer className="relative mt-24 overflow-hidden">
      <div className="pointer-events-none relative h-28 sm:h-40" aria-hidden="true">
        <div className="pixel absolute inset-x-0 bottom-0 h-full bg-[url(/art/hills-mid.png)] bg-[length:auto_100%] bg-repeat-x opacity-80" />
        <div className="pixel absolute inset-x-0 bottom-0 h-3/4 bg-[url(/art/hills-near.png)] bg-[length:auto_100%] bg-repeat-x" />
        <div className="absolute inset-x-0 bottom-3 mx-auto flex max-w-5xl justify-between px-6 sm:px-10"><Sprite id="momo" size={38} /><Art name="temple-violet" w={40} h={44} className="hidden h-20 w-auto sm:block" /><Sprite id="hoshi" size={38} /><Sprite id="riku" size={38} className="hidden sm:inline-block" /></div>
      </div>
      <div className="bg-white px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-12">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <p className="flex items-center gap-2 text-xl font-black tracking-tight"><Logo size={36} className="text-brand" />dojoburo</p>
            <p className="mt-3 max-w-xs text-soft">{t('Firewall for the agentic era.', 'Le pare-feu de l\'ère des agents.')}</p>
            <InstallButton lang={lang} className="mt-5 w-fit" />
          </div>
          {groups.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2 className="text-sm font-bold tracking-normal text-faint">{title}</h2>
              <ul className="mt-2">{links.map(([to, label]) => <li key={to}><Link href={href(lang, to)} className="inline-flex min-h-10 items-center font-semibold text-ink/85 transition-colors hover:text-brand-deep">{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <p className="mx-auto mt-10 max-w-6xl text-sm text-faint">© {new Date().getFullYear()} Dojoburo</p>
        {/* Forbidden in robots.txt and invisible: only a machine that ignores both follows it. */}
        <a href={TRAP} rel="nofollow noindex" tabIndex={-1} aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">.</a>
      </div>
    </footer>
  )
}
