/** Set once per build in next.config.ts. BUILD changes with every deployment, ICONS only when a drawing of the icons changes. */
export const BUILD = process.env.NEXT_PUBLIC_BUILD ?? 'dev'
export const ICONS = process.env.NEXT_PUBLIC_ICONS ?? 'dev'
/** A new drawing gets a new address: neither a browser nor an installed app can keep the old one. */
export const icon = (path: string) => `${path}?v=${ICONS}`
