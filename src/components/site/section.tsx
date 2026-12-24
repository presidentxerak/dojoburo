import type { ReactNode } from 'react'
import { Rise } from '@/components/ui/motion'

export function Section({ id, title, lead, children, wide = false, className = '' }: { id?: string; title: string; lead?: string; children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={`relative mx-auto w-full ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-5 py-16 sm:py-24 ${className}`}>
      <Rise className="mb-10 max-w-3xl sm:mb-14">
        <h2 id={id ? `${id}-title` : undefined} className="text-[clamp(2.1rem,5.4vw,3.9rem)]">{title}</h2>
        {lead && <p className="mt-4 max-w-2xl text-lg text-soft sm:text-xl">{lead}</p>}
      </Rise>
      {children}
    </section>
  )
}
export const PageHead = ({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) => (
  <div className="mx-auto max-w-6xl px-5 pb-10 pt-32 sm:pt-40">
    <h1 className="max-w-4xl text-[clamp(2.5rem,7vw,5rem)]">{title}</h1>
    <p className="mt-5 max-w-2xl text-lg text-soft sm:text-xl">{lead}</p>
    {children}
  </div>
)
