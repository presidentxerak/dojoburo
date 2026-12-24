import type { Foe, Place } from './poses'

/** The monster and the place of each pack. A pack we do not know meets the oni in the hall. */
export const CAST: Record<string, [Foe, Place]> = {
  'instruction-override': ['oni', 'hall'],
  'indirect-injection': ['mimic', 'gate'],
  'hidden-payloads': ['ghost', 'bamboo'],
  'prompt-leakage': ['spy', 'night'],
  'mcp-tool-poisoning': ['cobra', 'server'],
  'dangerous-commands': ['bomb', 'snow'],
  'secret-exfiltration': ['thief', 'vault'],
  'personal-data-egress': ['crow', 'sunset'],
  'covert-channels': ['worm', 'garden'],
  'cost-loop-breaker': ['glutton', 'market'],
}
export const FOE_OF = (slug: string): Foe => CAST[slug]?.[0] ?? 'oni'
export const PLACE_OF = (slug: string): Place => CAST[slug]?.[1] ?? 'hall'
