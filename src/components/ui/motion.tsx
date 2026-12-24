'use client'
import { LazyMotion, MotionConfig, m, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

const load = () => import('./features').then((r) => r.default)

/** Loads the animation engine after the page is readable, respects the system
 *  setting, and feeds the light that follows the pointer on live cards. */
export function Motion({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>('.card-live')
      if (!card || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const r = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${e.clientX - r.left}px`)
        card.style.setProperty('--my', `${e.clientY - r.top}px`)
      })
    }
    document.addEventListener('pointermove', move, { passive: true })
    return () => { document.removeEventListener('pointermove', move); cancelAnimationFrame(frame) }
  }, [])
  return <LazyMotion features={load} strict><MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 260, damping: 28 }}>{children}</MotionConfig></LazyMotion>
}

/** Moves slower or faster than the page. Only transforms: nothing is repainted. */
export function Parallax({ children, by = 80, className, style }: { children: ReactNode; by?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useSpring(useTransform(scrollYProgress, [0, 1], [by, -by]), { stiffness: 160, damping: 34, mass: 0.4 })
  return <div ref={ref} className={className} style={style}><m.div style={{ y: still ? 0 : y, willChange: 'transform' }}>{children}</m.div></div>
}

/** For the opening scene: the offset starts at zero, at the top of the page. */
export function HeroLayer({ children, by, className, style }: { children: ReactNode; by: number; className?: string; style?: CSSProperties }) {
  const still = useReducedMotion()
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 900], [0, by])
  return <m.div className={className} style={{ ...style, y: still ? 0 : y, willChange: 'transform' }}>{children}</m.div>
}

/** Content rises a little when it enters. It is readable without JavaScript. */
export function Rise({ children, delay = 0, className, as = 'div' }: { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'li' | 'section' }) {
  const Tag = m[as]
  return <Tag className={className} initial={{ y: 28 }} whileInView={{ y: 0 }} viewport={{ once: true, margin: '0px 0px -8% 0px' }} transition={{ type: 'spring', stiffness: 120, damping: 20, delay }}>{children}</Tag>
}
