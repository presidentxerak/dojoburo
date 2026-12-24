'use client'
import { useEffect, useRef, type PointerEvent as Press } from 'react'
import type { Params } from './scenes'
import type { Stage } from './stage'

/** Plays a scene while it is on screen. The code arrives with the first scene
 *  seen; a visitor who asked for less motion gets one still picture. */
export function Scene({ name, params, take = 0, place, className = '', unit, ground, still = false, onPress, rate = 1 }: {
  name: string; params: Params; take?: number | string; place?: string; className?: string
  /** Screen pixels for one pixel of the drawing. By default the scene fits the height. */
  unit?: { small: number; large: number }; ground?: number; still?: boolean; onPress?: (x: number, y: number) => void; rate?: number
}) {
  const box = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ params, still, rate })
  useEffect(() => { latest.current = { params, still, rate } })
  useEffect(() => {
    const canvas = box.current
    if (!canvas) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let stage: Stage | null = null, frame = 0, last = 0, seen = false, dead = false, width = 0, starting = false
    const tick = (now: number) => {
      frame = 0
      if (!stage || dead) return
      stage.rate = stage.rate < 1 ? stage.rate : latest.current.rate
      stage.update(last ? now - last : 16); last = now; stage.draw(); wake()
    }
    const wake = () => { if (!frame && stage && seen && !document.hidden && !calm && !latest.current.still) frame = requestAnimationFrame(tick) }
    const sleep = () => { cancelAnimationFrame(frame); frame = 0; last = 0 }
    const start = async () => {
      if (starting) return
      starting = true
      const [{ Stage, loaded }, { SCENES }] = await Promise.all([import('./stage'), import('./scenes')])
      if (dead) return
      const s = new Stage(canvas), def = SCENES[name] ?? SCENES['instruction-override']
      const fit = () => { const r = canvas.getBoundingClientRect(), h = unit ? r.height / (r.width < 700 ? unit.small : unit.large) : 112; if (r.width && r.height) s.size(canvas.clientWidth, canvas.clientHeight, h, unit ? h - (ground ?? 18) : 94) }
      const begin = () => { s.reset(); s.place = def.place; s.run(def.play(s, latest.current.params)) }
      fit(); width = canvas.clientWidth; begin(); s.update(1)
      const poster = () => { for (let t = 0; t < def.poster; t += 16) s.update(16); s.shake = 0; s.draw() }
      if (calm || latest.current.still) { if (calm && name === 'duel') latest.current.params.on?.('end', 0); await loaded(); if (!dead) poster() }
      stage = s; wake()
      resize = new ResizeObserver(() => { if (!canvas.clientWidth) return; fit(); if (Math.abs(canvas.clientWidth - width) > 40) { width = canvas.clientWidth; if (name !== 'duel') begin(); if (calm) poster() } s.draw() }); resize.observe(canvas)
    }
    let resize: ResizeObserver | null = null
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { void start(); wake() } else sleep() }, { rootMargin: '80px' })
    const eye = () => (document.hidden ? sleep() : wake())
    const again = () => { last = 0; wake() }
    io.observe(canvas); document.addEventListener('visibilitychange', eye); canvas.addEventListener('wake', again)
    return () => { dead = true; sleep(); io.disconnect(); resize?.disconnect(); document.removeEventListener('visibilitychange', eye); canvas.removeEventListener('wake', again) }
  }, [name, take, unit?.small, unit?.large, ground]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!still) box.current?.dispatchEvent(new Event('wake')) }, [still])
  const press = onPress ? (e: Press<HTMLCanvasElement>) => { const c = e.currentTarget, r = c.getBoundingClientRect(), k = c.width / r.width; onPress((e.clientX - r.left) * k, (e.clientY - r.top) * k) } : undefined
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {place && <img src={`/art/place/${place}.png`} alt="" width={320} height={112} loading="lazy" decoding="async" className="pixel absolute inset-0 h-full w-full object-cover object-bottom" />}
      <canvas ref={box} onPointerDown={press} className={`absolute inset-0 h-full w-full ${onPress ? 'cursor-crosshair touch-pan-y' : ''}`} />
    </div>
  )
}
