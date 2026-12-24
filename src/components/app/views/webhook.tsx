'use client'
import { useState } from 'react'
import { CopyButton } from '@/components/ui/code'
import { testWebhook, webhookSecret } from '@/app/actions/workspace'
import type { Agent } from '@/lib/workspace/types'
import { useWorkspace } from '../context'

export function WebhookPanel({ agent }: { agent: Agent }) {
  const w = useWorkspace()
  const { t } = w
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <section className="card p-6" aria-labelledby="hook">
      <h2 id="hook" className="text-xl font-bold tracking-tight">{t('Kill webhook', 'Webhook d\'arrêt')}</h2>
      {agent.kill_webhook_url ? <>
        <p className="code mt-3 break-all rounded-2xl bg-canvas px-4 py-3">{agent.kill_webhook_url}</p>
        {secret && <p className="mt-2 flex items-center gap-2 rounded-2xl bg-brand-soft pl-4"><code className="code min-w-0 flex-1 truncate">{secret}</code><CopyButton text={secret} lang={w.lang} /></p>}
        <div className="mt-4 flex flex-wrap gap-2">{!secret && <button type="button" className="btn btn-quiet btn-sm" onClick={async () => { const r = await w.run(webhookSecret(agent.id)); if (r) setSecret(r.secret) }}>{t('Show the secret', 'Afficher le secret')}</button>}<button type="button" disabled={busy} className="btn btn-quiet btn-sm" onClick={async () => { setBusy(true); await w.run(testWebhook(agent.id), t('Your address answered.', 'Votre adresse a répondu.')); setBusy(false) }}>{t('Send a test', 'Envoyer un test')}</button></div>
      </> : <p className="mt-2 text-soft">{t('Not set. Add an address in Edit to be told when this agent is paused.', 'Non défini. Ajoutez une adresse dans Modifier pour être prévenu quand cet agent est mis en pause.')}</p>}
    </section>
  )
}
