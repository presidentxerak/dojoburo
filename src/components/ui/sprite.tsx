import { FACES, ROBOTS } from '@/content/crew'

/** A character of the dojo. Tiny PNGs, enlarged without blur. */
export function Sprite({ id, size = 64, live = true, className = '', alt = '' }: { id: string; size?: number; live?: boolean; className?: string; alt?: string }) {
  const face = (FACES as readonly string[]).includes(id) ? id : 'yumi'
  let h = 0
  for (const c of face) h = (h * 31 + c.charCodeAt(0)) % 4000
  return (
    <span className={`sprite ${live ? 'live' : ''} ${className}`} style={{ width: size, height: Math.round((size * 33) / 26), ['--d' as string]: `-${h / 1000}s` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pixel" src={`/art/crew/${face}.png`} alt={alt} width={26} height={33} decoding="async" draggable={false} />
      {live && !ROBOTS.has(face) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="pixel lids" src={`/art/crew/${face}-blink.png`} alt="" width={26} height={33} decoding="async" draggable={false} />
      )}
    </span>
  )
}

export function Art({ name, w, h, className = '', alt = '', priority = false }: { name: string; w: number; h: number; className?: string; alt?: string; priority?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`pixel ${className}`} src={`/art/${name}.png`} width={w} height={h} alt={alt} decoding="async" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} draggable={false} />
}
