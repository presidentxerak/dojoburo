import { describe, expect, it } from 'vitest'
import manifest from '@/app/manifest'
import { deviceOf } from '@/lib/install'
// Demandé : « la PWA à installer sur son téléphone et son ordinateur ».
describe('install', () => {
  it('gives each device its own steps', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
    expect(deviceOf(`${mac} Version/18.1 Safari/605.1.15`)).toBe('mac-safari')
    expect(deviceOf(`${mac} Version/18.1 Safari/605.1.15`, 5)).toBe('ios')
    expect(deviceOf(`${mac} Chrome/143.0.0.0 Safari/537.36`)).toBe('desktop')
    expect(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) CriOS/143.0')).toBe('ios')
    expect(deviceOf('Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36')).toBe('android')
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('firefox')
  })
  it('has what a browser asks for before it offers to install', () => {
    const m = manifest()
    expect(m).toMatchObject({ id: '/', display: 'standalone', scope: '/' })
    for (const s of ['192x192', '512x512']) expect(m.icons!.some((i) => i.sizes === s)).toBe(true)
    // Demandé : « la PWA se met à jour automatiquement, ainsi que les icônes » : une icône modifiée change d'adresse.
    for (const i of m.icons!) expect(i.src).toMatch(/\?v=\w+$/)
  })
})
