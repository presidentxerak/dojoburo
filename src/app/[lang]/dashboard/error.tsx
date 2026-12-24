'use client'
import { Sprite } from '@/components/ui/sprite'
export default function Error({ reset }: { reset: () => void }) {
  return <main id="main" className="grid min-h-dvh place-items-center p-5"><div className="card max-w-md p-8 text-center"><Sprite id="tetsu" size={92} /><h1 className="mt-5 text-3xl">The dashboard could not load.</h1><p className="mt-2 text-soft">Your agents are still guarded. <span lang="fr">Vos agents restent protégés.</span></p><button type="button" onClick={reset} className="btn btn-primary mt-6">Try again · Réessayer</button></div></main>
}
