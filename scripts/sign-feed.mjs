/**
 * Optional signature of the threat feed.
 *   node scripts/sign-feed.mjs --new-key   prints a key pair (keep the private one secret)
 *   THREAT_FEED_PRIVATE_KEY=... node scripts/sign-feed.mjs   writes threat-packs/index.json.sig
 */
import { createPrivateKey, generateKeyPairSync, sign } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
if (process.argv.includes('--new-key')) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  console.log(`THREAT_FEED_PUBLIC_KEY=${publicKey.export({ format: 'der', type: 'spki' }).toString('base64')}\nTHREAT_FEED_PRIVATE_KEY=${privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')}`)
} else {
  const key = process.env.THREAT_FEED_PRIVATE_KEY
  if (!key) { console.error('THREAT_FEED_PRIVATE_KEY is missing'); process.exit(1) }
  writeFileSync('threat-packs/index.json.sig', `${sign(null, readFileSync('threat-packs/index.json'), createPrivateKey({ key: Buffer.from(key, 'base64'), format: 'der', type: 'pkcs8' })).toString('base64')}\n`)
  console.log('threat-packs/index.json.sig written')
}
