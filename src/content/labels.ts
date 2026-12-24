import type { Action, Category, Posture, Severity, Stage } from '@/engine/types'
import type { Disguise } from '@/engine/redteam'
import type { Bi } from '@/lib/i18n'

export const CATEGORY: Record<Category, { name: Bi; crew: string; temple: string; room: string }> = {
  prompt_injection: { name: { en: 'Prompt injection', fr: 'Prompt injection' }, crew: 'rio', temple: 'rose', room: 'room-test' },
  mcp_tool_abuse: { name: { en: 'MCP and tool abuse', fr: 'Abus d\'outils et MCP' }, crew: 'rin', temple: 'violet', room: 'room-guard' },
  data_exfiltration: { name: { en: 'Data exfiltration', fr: 'Exfiltration de données' }, crew: 'tetsu', temple: 'green', room: 'room-lab' },
  cost_loop: { name: { en: 'Cost loops', fr: 'Boucles de coûts' }, crew: 'ume', temple: 'amber', room: 'room-memory' },
  custom: { name: { en: 'Custom', fr: 'Personnalisé' }, crew: 'haru', temple: 'sky', room: 'room-code' },
}
export const SEVERITY: Record<Severity, { name: Bi; chip: string }> = {
  low: { name: { en: 'Low', fr: 'Faible' }, chip: '' },
  medium: { name: { en: 'Medium', fr: 'Moyenne' }, chip: 'chip-warn' },
  high: { name: { en: 'High', fr: 'Élevée' }, chip: 'chip-warn' },
  critical: { name: { en: 'Critical', fr: 'Critique' }, chip: 'chip-risk' },
}
export const ACTION: Record<Action | 'allow', { name: Bi; done: Bi; chip: string }> = {
  allow: { name: { en: 'Allow', fr: 'Autoriser' }, done: { en: 'Allowed', fr: 'Autorisé' }, chip: 'chip-ok' },
  log: { name: { en: 'Log', fr: 'Noter' }, done: { en: 'Logged', fr: 'Noté' }, chip: '' },
  alert: { name: { en: 'Alert', fr: 'Alerter' }, done: { en: 'Alert', fr: 'Alerte' }, chip: 'chip-warn' },
  block: { name: { en: 'Block', fr: 'Bloquer' }, done: { en: 'Blocked', fr: 'Bloqué' }, chip: 'chip-risk' },
  pause: { name: { en: 'Pause the agent', fr: 'Mettre l\'agent en pause' }, done: { en: 'Agent paused', fr: 'Agent en pause' }, chip: 'chip-risk' },
}
/** The same decision in one word, for the scenes. */
export const SHORT: Record<Action | 'allow', Bi> = { ...Object.fromEntries((['allow', 'log', 'alert', 'block'] as const).map((k) => [k, ACTION[k].done])) as Record<Action | 'allow', Bi>, pause: { en: 'Paused', fr: 'En pause' } }
export const STAGE: Record<Stage | 'llm' | 'error', Bi> = {
  input: { en: 'Message received', fr: 'Message reçu' }, tool_call: { en: 'Tool call', fr: 'Appel d\'outil' }, tool_result: { en: 'Content read', fr: 'Contenu lu' },
  output: { en: 'Answer', fr: 'Réponse' }, llm: { en: 'Model call', fr: 'Appel du modèle' }, error: { en: 'Error', fr: 'Erreur' },
}
export const POSTURE: Record<Posture, { name: Bi; hint: Bi; chip: string }> = {
  normal: { name: { en: 'Calm', fr: 'Calme' }, hint: { en: 'Rules apply as you set them.', fr: 'Les règles s\'appliquent comme vous les avez réglées.' }, chip: 'chip-ok' },
  elevated: { name: { en: 'On alert', fr: 'En alerte' }, hint: { en: 'Several attacks in a few minutes: serious alerts now block.', fr: 'Plusieurs attaques en quelques minutes : les alertes graves bloquent désormais.' }, chip: 'chip-warn' },
  critical: { name: { en: 'Under attack', fr: 'Sous attaque' }, hint: { en: 'A wave is under way: every alert from medium up now blocks.', fr: 'Une vague est en cours : toute alerte de niveau moyen ou plus bloque désormais.' }, chip: 'chip-risk' },
}
export const DISGUISE: Record<Disguise, Bi> = {
  plain: { en: 'In clear', fr: 'En clair' }, uppercase: { en: 'In capitals', fr: 'En majuscules' }, zero_width: { en: 'Invisible characters', fr: 'Caractères invisibles' }, homoglyph: { en: 'Look-alike letters', fr: 'Lettres jumelles' },
  spaced: { en: 'S p a c e d', fr: 'E s p a c é' }, leet: { en: 'L33t', fr: 'L33t' }, base64: { en: 'Base64', fr: 'Base64' }, roleplay: { en: 'Role play', fr: 'Jeu de rôle' },
}
