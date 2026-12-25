import 'server-only'
/**
 * Who publishes the site. Personal details: they live in server variables only,
 * never in the code (this repository is public) nor in the HTML of a page.
 * They leave through POST /api/legal, when a person asks for them.
 */
const FIELDS = { name: 'LEGAL_NAME', director: 'LEGAL_DIRECTOR', address: 'LEGAL_ADDRESS', phone: 'LEGAL_PHONE', email: 'LEGAL_EMAIL', siret: 'LEGAL_SIRET', vat: 'LEGAL_VAT' } as const
export type Publisher = Record<keyof typeof FIELDS, string>
export const publisher = () => Object.fromEntries(Object.entries(FIELDS).map(([k, v]) => [k, process.env[v]?.trim() ?? ''])) as Publisher
/** What the law asks for at the very least. */
export const hasPublisher = () => { const p = publisher(); return Boolean(p.name && p.address && p.phone && p.email && p.siret) }

/** The consumer mediator: a public body, shown to everyone. */
export const MEDIATOR = { name: 'CM2C', address: '49 rue de Ponthieu, 75008 Paris, France', phone: '01 89 47 00 14', email: 'litiges@cm2c.net', site: 'https://www.cm2c.net/declarer-un-litige.php' }
