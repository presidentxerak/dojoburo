import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { TAGLINE } from '@/lib/seo'
import { LangParams, type Lang } from '@/lib/i18n'

export const dynamic = 'force-static'
export const dynamicParams = false
export const generateStaticParams = LangParams
const file = (p: string) => readFile(join(/*turbopackIgnore: true*/ process.cwd(), p))
const src = async (p: string) => `data:image/png;base64,${(await file(`public/art/${p}.png`)).toString('base64')}`

/** The image shown when a page is shared. */
export async function GET(_req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang
  const [black, regular, dojo, near, mid, rio, rin, hana] = await Promise.all([file('src/fonts/Outfit-900.ttf'), file('src/fonts/Outfit-400.ttf'), src('dojo'), src('hills-near'), src('hills-mid'), src('crew/rio'), src('crew/rin'), src('crew/hana')])
  const px = { imageRendering: 'pixelated' as const }
  /* eslint-disable jsx-a11y/alt-text, @next/next/no-img-element */
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: 'linear-gradient(180deg, #bfe0ff, #f5f4fb 75%)', fontFamily: 'Outfit', position: 'relative' }}>
      <img src={mid} width={1200} height={210} style={{ position: 'absolute', bottom: 0, left: 0, ...px }} />
      <img src={dojo} width={400} height={505} style={{ position: 'absolute', bottom: 0, right: 40, ...px }} />
      <img src={near} width={1200} height={110} style={{ position: 'absolute', bottom: -46, left: 0, ...px }} />
      <img src={rio} width={104} height={132} style={{ position: 'absolute', bottom: 26, left: 80, ...px }} />
      <img src={hana} width={104} height={132} style={{ position: 'absolute', bottom: 26, left: 220, ...px }} />
      <img src={rin} width={104} height={132} style={{ position: 'absolute', bottom: 26, left: 360, ...px }} />
      <div style={{ display: 'flex', flexDirection: 'column', padding: '64px 80px', width: 800 }}>
        <div style={{ fontSize: 40, fontWeight: 900, color: '#7c3aed', letterSpacing: -1 }}>dojoburo</div>
        <div style={{ fontSize: lang === 'fr' ? 80 : 92, fontWeight: 900, color: '#1a1330', letterSpacing: -4, lineHeight: 1, marginTop: 22 }}>{TAGLINE[lang]}</div>
      </div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'Outfit', data: black, weight: 900 }, { name: 'Outfit', data: regular, weight: 400 }] },
  )
}
