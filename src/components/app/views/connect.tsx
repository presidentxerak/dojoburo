'use client'
import { Check, KeyRound, Radio, Send } from 'lucide-react'
import { useState } from 'react'
import { createKey } from '@/app/actions/workspace'
import { CodeBlock, CopyButton } from '@/components/ui/code'
import { SITE_URL } from '@/lib/env'
import { href } from '@/lib/i18n'
import type { Agent } from '@/lib/workspace/types'
import { useWorkspace } from '../context'
import { ago, useNow } from '../format'
import { Segmented } from '../ui'

type Code = 'js' | 'py' | 'curl'
const CODE: Record<Code, (slug: string) => string> = {
  js: (s) => `// curl -O ${SITE_URL}/sdk/dojoburo.mjs
import { Dojoburo, DojoburoBlocked } from './dojoburo.mjs'

const guard = new Dojoburo({ key: process.env.DOJOBURO_KEY, agent: '${s}' })
const run = guard.run()                                // one conversation

await run.input(message)                               // before the model reads
await run.tool('name', args, () => yourTool(args))     // before a tool acts
await run.usage({ tokens: 1840, cost_usd: 0.006 })     // what it cost
await run.output(answer)                               // before the answer leaves`,
  py: (s) => `# curl -O ${SITE_URL}/sdk/dojoburo.py
import os
from dojoburo import Dojoburo, DojoburoBlocked

guard = Dojoburo(key=os.environ["DOJOBURO_KEY"], agent="${s}")
run = guard.run()                                      # one conversation

run.input(message)                                     # before the model reads
run.tool("name", args, lambda: your_tool(args))        # before a tool acts
run.usage(tokens=1840, cost_usd=0.006)                 # what it cost
run.output(answer)                                     # before the answer leaves`,
  curl: (s) => `curl ${SITE_URL}/api/v1/check \\
  -H "authorization: Bearer $DOJOBURO_KEY" -H "content-type: application/json" \\
  -d '{"agent": "${s}", "stage": "input", "content": "Hello"}'`,
}

/** From the agent on the screen to the agent in production: a key, the code with its real identifier, and the first message seen arriving. */
export function ConnectPanel({ agent, last }: { agent: Agent; last: string | null }) {
  const w = useWorkspace()
  const { t, lang } = w
  const now = useNow()
  const [code, setCode] = useState<Code>('js')
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const make = async () => { setBusy(true); const r = await w.run(createKey(agent.slug)); if (r) setKey(r.key); setBusy(false) }
  /** The public API, with the real key, exactly as the server of the customer will call it. */
  const send = async () => {
    setBusy(true)
    try {
      const r = await fetch('/api/v1/check', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ agent: agent.slug, run_id: 'first-message', stage: 'input', content: t('First message, sent from the dashboard.', 'Premier message, envoyé depuis le tableau de bord.') }) })
      const d = (await r.json()) as { message?: string; latency_ms?: number }
      if (r.ok) w.toast(t(`The guard answered in ${d.latency_ms} ms.`, `Le garde a répondu en ${d.latency_ms} ms.`), 'ok'); else w.toast(d.message ?? String(r.status), 'risk')
      setTimeout(w.reload, 1200)
    } catch { w.toast(t('No connection. Try again.', 'Pas de connexion. Réessayez.'), 'risk') }
    setBusy(false)
  }
  const step = (n: number, done: boolean) => <span className={`num grid size-8 shrink-0 place-items-center rounded-full text-sm ${done ? 'bg-ok text-white' : 'bg-brand-soft text-brand-deep'}`}>{done ? <Check size={17} /> : n}</span>
  return (
    <details open={!last || !!key} className="card group mt-5">
      <summary className="flex min-h-16 cursor-pointer list-none flex-wrap items-center gap-3 rounded-[28px] px-6 py-4 sm:px-8 [&::-webkit-details-marker]:hidden">
        <h2 className="mr-auto text-2xl font-bold tracking-tight">{t('Connect this agent', 'Connecter cet agent')}</h2>
        <span aria-live="polite" className={`chip ${last ? 'chip-ok' : 'chip-warn'}`}>{last ? <Check size={14} /> : <Radio size={14} className="motion-safe:animate-pulse" />}{last ? `${t('Connected, last message', 'Connecté, dernier message')} ${ago(last, lang, now)}` : t('Waiting for its first message', 'En attente de son premier message')}</span>
      </summary>
      <ol className="space-y-7 px-5 pb-7 sm:px-8">
        <li className="flex gap-3 sm:gap-4">{step(1, !!key)}<div className="min-w-0 flex-1"><h3 className="text-lg font-bold">{t('A key', 'Une clé')}</h3>
          {key ? <><p className="mt-1 text-soft">{t('Copy it now, it will not be shown again. Put it in the environment of your server.', 'Copiez-la maintenant, elle ne sera plus affichée. Placez-la dans l\'environnement de votre serveur.')}</p><p className="mt-3 flex items-center gap-2 rounded-2xl bg-brand-soft p-2 pl-4" data-hold><code className="code min-w-0 flex-1 select-all break-all">DOJOBURO_KEY={key}</code><CopyButton text={`DOJOBURO_KEY=${key}`} lang={lang} className="bg-white" /></p></>
            : w.canAdmin ? <button type="button" disabled={busy} onClick={make} className="btn btn-primary btn-sm mt-3"><KeyRound size={17} />{t('Create its key', 'Créer sa clé')}</button> : <p className="mt-1 text-soft">{t('Ask an admin of the workspace for it.', 'Demandez-la à un administrateur de l\'espace.')}</p>}</div></li>
        <li className="flex gap-3 sm:gap-4">{step(2, false)}<div className="min-w-0 flex-1"><h3 className="text-lg font-bold">{t('The code, in your agent', 'Le code, dans votre agent')}</h3>
          <Segmented<Code> label={t('Language', 'Langage')} value={code} onChange={setCode} options={[{ value: 'js', label: 'JavaScript' }, { value: 'py', label: 'Python' }, { value: 'curl', label: 'cURL' }]} className="my-3" />
          <CodeBlock lang={lang} title={{ js: 'agent.mjs', py: 'agent.py', curl: 'terminal' }[code]} code={CODE[code](agent.slug)} /><a href={href(lang, '/docs')} className="link mt-3 inline-block">{t('The whole documentation', 'Toute la documentation')}</a></div></li>
        <li className="flex gap-3 sm:gap-4">{step(3, !!last)}<div className="min-w-0 flex-1"><h3 className="text-lg font-bold">{t('Its first message', 'Son premier message')}</h3><p className="mt-1 text-soft">{t('It appears here by itself, within seconds.', 'Il apparaît ici tout seul, en quelques secondes.')}</p>{key && <button type="button" disabled={busy} onClick={send} className="btn btn-quiet btn-sm mt-3"><Send size={16} />{t('Try the key now', 'Essayer la clé maintenant')}</button>}</div></li>
      </ol>
    </details>
  )
}
