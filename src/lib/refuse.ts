import 'server-only'
import { after, type NextRequest } from 'next/server'
import { fail } from './http'
import { reportVisitor, visitorId } from './visitor'

const ERRORS: Record<string, [number, string, Record<string, string>?]> = {
  invalid_key: [401, 'The API key is missing, wrong or revoked.', { 'www-authenticate': 'Bearer' }],
  unknown_agent: [404, 'No agent has this identifier in the workspace of this key.'],
  rate_limited: [429, 'Too many calls for this key. Try again in a minute.', { 'retry-after': '30' }],
  quota_exceeded: [402, 'The monthly number of checks of the plan has been reached.'],
  not_configured: [503, 'This deployment has no database configured.'],
  unavailable: [503, 'The guard could not reach its database.', { 'retry-after': '2' }],
}
export function refuse(req: NextRequest, code: string) {
  const [status, message, headers] = ERRORS[code] ?? ERRORS.unavailable
  // Someone trying keys one after the other ends up on the ban list.
  if (code === 'invalid_key') { const fp = visitorId(req.headers); after(() => reportVisitor(fp, 'bad_key', req.nextUrl.pathname, 6)) }
  return fail(status, code, message, headers)
}
