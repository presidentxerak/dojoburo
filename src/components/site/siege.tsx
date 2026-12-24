'use client'
import { Pause, Play, Swords } from 'lucide-react'
import { useRef, useState } from 'react'
import { Scene } from '@/game/scene'
import { tr, type Lang } from '@/lib/i18n'

/** The dojo under attack. Touch the scene: an attack falls there. */
export function Siege({ lang }: { lang: Lang }) {
  const t = tr(lang)
  const [still, setStill] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const send = async (x: number, y: number) => { setStill(false); (await import('@/game/scenes')).drop(x, y) }
  const anywhere = () => { const c = box.current?.querySelector('canvas'); if (c) void send(c.width * (0.2 + Math.random() * 0.6), c.height * 0.35) }
  return (
    <div ref={box} className="absolute inset-0 z-10">
      <Scene name="siege" params={{ fr: lang === 'fr' }} unit={{ small: 2, large: 3 }} ground={34} still={still} onPress={send} className="h-full" />
      <div className="absolute inset-x-0 bottom-6 flex justify-center gap-2 px-5 sm:bottom-10 motion-reduce:hidden">
        <button type="button" onClick={anywhere} className="btn btn-quiet btn-sm"><Swords size={17} className="text-risk" />{t('Send an attack', 'Envoyer une attaque')}</button>
        <button type="button" onClick={() => setStill(!still)} aria-label={still ? t('Play the scene', 'Lancer la scène') : t('Pause the scene', 'Mettre la scène en pause')} className="btn btn-quiet btn-sm !px-3">{still ? <Play size={17} /> : <Pause size={17} />}</button>
      </div>
    </div>
  )
}
