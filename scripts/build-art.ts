/** Paints the pixel world once, at build time, into public/art. */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { Grid, rng, shade } from '../art/grid'
import { drawChibi } from '../art/chibi'
import { SPECS } from '../art/specs'
import { toPng } from '../art/png'
import { drawFloor } from '../art/floors'
import { drawRoof, drawFloorStrip, drawBase } from '../art/facade'
import { drawCloud } from '../art/sky'
import { drawSheet, drawWeapons } from '../art/fighters'
import { drawFoe, drawFoeSheet } from '../art/foes'
import { drawPlace } from '../art/places'
import { FOES, PLACES, WEAPONS, WEAPON_CELL } from '../src/game/poses'
import { drawTempleIcon, drawWorld } from '../art/world'

const out = 'public/art'
rmSync(out, { recursive: true, force: true })
for (const d of ['crew', 'arm', 'fight', 'foe', 'place']) mkdirSync(`${out}/${d}`, { recursive: true })
let bytes = 0, files = 0
const save = (name: string, g: Grid) => { const b = toPng(g); bytes += b.length; files++; writeFileSync(`${out}/${name}.png`, b) }

for (const [id, spec] of Object.entries(SPECS)) {
  save(`crew/${id}`, drawChibi(spec))
  save(`fight/${id}`, drawSheet(spec))
  if (spec.species !== 'robot') save(`crew/${id}-blink`, drawChibi({ ...spec, eyes: 'sleepy' }))
}

// The fights: one monster per pack, the weapons, the places.
const arms = drawWeapons()
save('fight/weapons', arms)
WEAPONS.forEach((n, row) => { const one = new Grid(40, 40); for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) one.set(i, j, arms.rawAt(14 * WEAPON_CELL + i + (n === 'spear' ? 20 : n === 'staff' ? 16 : 26), row * WEAPON_CELL + j + (n === 'spear' ? 12 : n === 'staff' ? 16 : 6))); save(`arm/${n}`, one) })
for (const f of FOES) { save(`foe/${f}`, drawFoeSheet(f)); save(`foe/${f}-one`, drawFoe(f, 0)) }
for (const p of PLACES) save(`place/${p}`, drawPlace(p))

const TINTS = { violet: '#7c3aed', rose: '#e11d48', amber: '#d97706', sky: '#0284c7', green: '#059669', slate: '#475569' }
Object.entries(TINTS).forEach(([k, c], i) => save(`temple-${k}`, drawTempleIcon(c, i, false)))
;[1, 2, 3].forEach((s) => save(`cloud-${s}`, drawCloud(s)))

// The rooms of the dojo, one per function.
save('room-test', drawFloor('consult', '#e11d48', 3))
save('room-guard', drawFloor('ops', '#7c3aed', 1))
save('room-memory', drawFloor('study', '#d97706', 2))
save('room-lab', drawFloor('lab', '#059669', 1))
save('room-code', drawFloor('code', '#0284c7', 2))

// The dojo itself: roof, two storeys, steps.
const strip = drawFloorStrip()
const parts = [drawRoof('#7c3aed'), drawFloor('ops', '#7c3aed', 1), strip, drawFloor('app', '#7c3aed', 3), drawBase('#7c3aed')]
const dojo = new Grid(160, parts.reduce((n, p) => n + p.h, 0))
let y = 0
for (const p of parts) { dojo.blit(p, 0, y); y += p.h }
save('dojo', dojo)

/** Rolling hills that tile horizontally, from far (pale) to near. */
function hills(w: number, h: number, color: string, seed: number, trees: string[]): Grid {
  const g = new Grid(w, h)
  const r = rng(seed)
  const waves = [1, 2, 3, 5].map((k) => ({ k, a: (h / 5) / Math.sqrt(k) * (0.5 + r()), p: r() * 6.28 }))
  const top = (x: number) => Math.round(h * 0.55 + waves.reduce((n, o) => n + Math.sin((x / w) * 6.283 * o.k + o.p) * o.a * 0.5, 0))
  const light = shade(color, 0.18), dark = shade(color, -0.07)
  for (let x = 0; x < w; x++) for (let yy = Math.max(0, top(x)); yy < h; yy++) g.set(x, yy, yy - top(x) < 2 ? light : (x * 3 + yy * 5) % 23 === 0 ? dark : color)
  for (let x = 4 + Math.floor(r() * 6); trees.length && x < w - 6; x += 9 + Math.floor(r() * 26)) {
    const c = trees[Math.floor(r() * trees.length)], b = top(x) + 1, s = 3 + Math.floor(r() * 3)
    g.rect(x, b - 3, 1, 4, '#6b4a34')
    for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) if (i * i + j * j * 1.5 <= s * s) g.set(x + i, b - 4 - s + j + 2, (i + j) % 3 === 0 ? shade(c, 0.22) : j > s / 2 ? shade(c, -0.12) : c)
  }
  return g
}
save('hills-far', hills(320, 60, '#d9d3f5', 5, []))
save('hills-mid', hills(320, 56, '#b9d8c2', 9, ['#a5cdb1', '#f3bcd3', '#a5cdb1']))
save('hills-near', hills(320, 46, '#6cc46a', 21, ['#3f9d4e', '#f39cc0', '#3f9d4e', '#f7b267']))

// The map of the perimeter, a temple per family of threats.
const spots = [80, 240, 400, 560].flatMap((x) => [{ x, y: 78 }]).concat([{ x: 560, y: 196 }, { x: 400, y: 196 }, { x: 240, y: 196 }, { x: 80, y: 196 }])
const world = drawWorld(640, 266, spots, 7)
Object.values(TINTS).concat(['#7c3aed', '#0284c7']).forEach((c, i) => world.blit(drawTempleIcon(c, i, false), spots[i].x - 20, spots[i].y - 26))
save('world', world)
console.log(`art: ${files} images, ${(bytes / 1024).toFixed(0)} KB`)
