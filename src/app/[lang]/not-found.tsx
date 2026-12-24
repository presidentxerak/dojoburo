import { Sprite } from '@/components/ui/sprite'
/** The language of a missing page is unknown: both are shown. */
export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center p-5">
      <div className="card max-w-md p-8 text-center sm:p-10">
        <Sprite id="rin" size={92} />
        <h1 className="mt-5 text-4xl">This door leads nowhere.</h1>
        <p className="mt-3 text-soft">Rin checked the perimeter: the page does not exist.</p>
        <p lang="fr" className="mt-1 text-soft">Rin a vérifié le périmètre : cette page n&apos;existe pas.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn btn-primary mt-6">Home · Accueil</a>
      </div>
    </main>
  )
}
