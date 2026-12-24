'use client'
import { m } from 'framer-motion'
import { useEffect, useState } from 'react'
export function DocsNav({ items, label }: { items: [string, string][]; label: string }) {
  const [on, setOn] = useState(items[0][0])
  useEffect(() => {
    const io = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) setOn(e.target.id) }, { rootMargin: '-20% 0px -70% 0px' })
    for (const [id] of items) { const el = document.getElementById(id); if (el) io.observe(el) }
    return () => io.disconnect()
  }, [items])
  return (
    <nav aria-label={label} className="sticky top-20 z-20 -mx-5 lg:top-28 lg:mx-0 lg:self-start">
      <ul className="no-bar glass flex gap-1 overflow-x-auto px-4 py-2 lg:flex-col lg:rounded-3xl lg:bg-white lg:p-2 lg:shadow-card">
        {items.map(([id, text]) => <li key={id}><a href={`#${id}`} aria-current={on === id ? 'location' : undefined} className={`relative isolate flex min-h-10 items-center whitespace-nowrap rounded-full px-4 font-semibold transition-colors lg:rounded-2xl ${on === id ? 'text-brand-deep' : 'text-soft hover:text-ink'}`}>{on === id && <m.span layoutId="toc" className="absolute inset-0 -z-10 rounded-[inherit] bg-brand-soft" />}{text}</a></li>)}
      </ul>
    </nav>
  )
}
