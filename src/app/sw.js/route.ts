import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BUILD, icon } from '@/lib/build'
export const dynamic = 'force-static'
/** Stamped with the build: one changed byte is what makes an installed app fetch the new version. */
export function GET() {
  const code = readFileSync(join(process.cwd(), 'src/pwa/worker.js'), 'utf8').replace('__BUILD__', BUILD).replace('__ICON__', icon('/icons/icon-192.png'))
  return new Response(code, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' } })
}
