import type { ReactNode } from 'react'
export const Prose = ({ sections }: { sections: { title: string; body: ReactNode[] }[] }) => (
  <div className="mx-auto max-w-3xl space-y-6 px-5">
    {sections.map((s) => <section key={s.title} className="card p-6 sm:p-9"><h2 className="text-2xl sm:text-3xl">{s.title}</h2><div className="mt-4 space-y-3 text-soft">{s.body.map((b, i) => (typeof b === 'string' ? <p key={i}>{b}</p> : <div key={i}>{b}</div>))}</div></section>)}
  </div>
)
