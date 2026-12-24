// LES MONSTRES · un par pack. Ils regardent vers la gauche. Quatre images :
// deux pour avancer, une pour attaquer, une quand ils encaissent.
import { Grid, shade } from './grid'
import { oval, stroke } from './fighters'
import { FOE_CELL, FOE_FRAMES, FOES, type Foe } from '../src/game/poses'

const INK = '#1b1530', W = '#ffffff', GOLD = '#f7c948'
const eye = (g: Grid, x: number, y: number, hurt: boolean, w = 3, h = 4) => { if (hurt) { g.set(x, y, INK); g.set(x + 1, y + 1, INK); g.set(x + 2, y, INK); g.set(x, y + 2, INK); g.set(x + 2, y + 2, INK) } else { g.rect(x, y, w, h, W); g.rect(x, y + 1, 2, h - 1, INK) } }
const teeth = (g: Grid, x: number, y: number, w: number, open: number, c = '#5a1030') => { g.rect(x, y, w, open, c); for (let i = 0; i < w; i += 3) { g.set(x + i, y, W); g.set(x + i + 1, y, W); if (open > 3) g.set(x + i + 1, y + open - 1, W) } }
const feet = (g: Grid, f: number, a: number, b: number, c: string) => { const up = f === 1 ? 1 : 0; g.rect(a, 38 - up, 6, 3, c); g.rect(b, 37 + up, 6, 3, c) }

const draw: Record<Foe, (g: Grid, f: number) => void> = {
  // Il hurle ses ordres dans un porte-voix : détournement d'instructions.
  oni(g, f) {
    const c = '#e5344f', hurt = f === 3, d = f === 1 ? 1 : 0
    feet(g, f, 17, 27, '#7f1d3a'); g.rect(17, 29 + d, 16, 9, '#f59e0b'); for (let x = 18; x < 32; x += 4) g.rect(x, 31 + d, 2, 4, INK)
    oval(g, 25, 19 + d, 13, 12, c); g.rect(14, 24 + d, 22, 4, shade(c, -0.15))
    stroke(g, 16, 8 + d, 13, 2 + d, 3, '#fde8c8'); stroke(g, 34, 8 + d, 37, 2 + d, 3, '#fde8c8'); oval(g, 26, 8 + d, 7, 3, '#3b1020')
    eye(g, 16, 14 + d, hurt, 4, 4); eye(g, 25, 14 + d, hurt, 4, 4); if (!hurt) { stroke(g, 15, 12 + d, 20, 13 + d, 1, INK); stroke(g, 25, 13 + d, 30, 11 + d, 1, INK) }
    teeth(g, 17, 22 + d, 12, f === 2 ? 7 : 3); g.set(17, 21 + d, W); g.set(28, 21 + d, W)
    if (f < 3) { const x = f === 2 ? 2 : 5; stroke(g, 34, 27, 14, 26 + d, 3, c); for (let i = 0; i < 9; i++) g.vline(x + i, 25 + d - Math.round((9 - i) * 0.7), 3 + Math.round((9 - i) * 1.4), i < 2 ? GOLD : '#94a3b8') }
  },
  // Un colis qui mord : l'injection indirecte.
  mimic(g, f) {
    const lift = f === 2 ? 12 : f === 1 ? 5 : 3, c = '#d99a5b'
    feet(g, f, 13, 30, '#7c3a1d')
    g.rect(8, 22, 33, 17, c); g.rect(8, 36, 33, 3, shade(c, -0.2)); g.rect(22, 22, 5, 17, '#f3d9a4'); g.rect(30, 28, 8, 6, W); g.hline(31, 30, 6, '#7c3aed'); g.hline(31, 32, 4, '#94a3b8')
    g.rect(9, 22 - lift, 31, lift, '#5a1030'); for (let x = 10; x < 39; x += 4) { g.rect(x, 21, 2, 2, W); g.rect(x + 2, 22 - lift, 2, 2, W) }
    if (f === 2) { stroke(g, 20, 20, 5, 25, 3, '#ff6b8b'); g.set(4, 26, '#ff6b8b') }
    g.rect(7, 14 - lift, 35, 9, shade(c, 0.12)); g.rect(22, 14 - lift, 5, 9, '#f3d9a4'); eye(g, 13, 15 - lift, f === 3, 4, 5); eye(g, 31, 15 - lift, f === 3, 4, 5)
  },
  // On ne le voit qu'à la lumière : les charges dissimulées.
  ghost(g, f) {
    const c = '#d8dcff', d = f === 1 ? 2 : 0, r = f === 2 ? 2 : 0
    oval(g, 25, 16 + d, 13 + r, 13, c); g.rect(12 - r, 16 + d, 27 + r * 2, 15, c); for (let i = 0; i < 5; i++) g.rect(12 + i * 6, 31 + d, 4, 3 + ((i + f) % 2) * 3, c); oval(g, 33, 14 + d, 4, 9, shade(c, -0.1))
    oval(g, 18, 15 + d, 2.4, f === 3 ? 1 : 3.4, INK); oval(g, 28, 15 + d, 2.4, f === 3 ? 1 : 3.4, INK); g.set(17, 13 + d, W); g.set(27, 13 + d, W); oval(g, 23, 24 + d, f === 2 ? 4 : 2, f === 2 ? 5 : 2, INK)
    stroke(g, 13, 22 + d, 5, 19 + d + (f === 2 ? -6 : 2), 4, c); g.rect(14, 1 + d, 21, 4, '#7c3aed'); for (const x of [16, 21, 26, 31]) g.rect(x, 2 + d, 2, 2, x % 2 ? '#c4b5fd' : W)
  },
  // Un œil volant qui veut lire le prompt système.
  spy(g, f) {
    const y = f === 1 ? 18 : 21, up = f === 1 ? 6 : -5
    for (const s of [-1, 1]) { stroke(g, 25 + s * 10, y, 25 + s * 19, y - up, 4, '#5b21b6'); stroke(g, 25 + s * 19, y - up, 25 + s * 17, y + 7, 3, '#7c3aed') }
    oval(g, 25, y, 13, 13, '#6d28d9'); oval(g, 23, y, 10, f === 3 ? 2 : 9, W); if (f < 3) { oval(g, 20, y, 5.5, 5.5, f === 2 ? '#ef4444' : '#22c55e'); oval(g, 19, y, 2.5, 3.5, INK); g.rect(20, y - 3, 2, 2, W) }
    g.hline(17, y - 12, 15, INK); g.rect(20, y - 17, 10, 5, '#312e81'); g.hline(20, y - 13, 10, GOLD)
  },
  // Une prise qui se dresse comme un serpent : l'outil MCP empoisonné.
  cobra(g, f) {
    const c = '#22a35a', x = f === 2 ? -6 : f === 3 ? 5 : f
    oval(g, 28, 36, 14, 4, shade(c, -0.15)); oval(g, 30, 32, 10, 3, c); stroke(g, 32, 31, 25 + x, 18, 6, c); oval(g, 23 + x, 12, 11, 9, c); oval(g, 23 + x, 13, 7, 7, '#86efac')
    for (let i = 0; i < 4; i++) g.hline(25 + Math.round(x / 2) - 2, 21 + i * 3, 5, '#bbf7d0')
    oval(g, 20 + x, 10, 7, 6, c); eye(g, 14 + x, 7, f === 3); eye(g, 21 + x, 7, f === 3)
    g.rect(10 + x, 12, 5, 6, '#475569'); g.rect(6 + x, 13, 4, 1, GOLD); g.rect(6 + x, 16, 4, 1, GOLD); if (f === 2) { g.set(5 + x, 19, '#a3e635'); g.rect(3 + x, 21, 2, 2, '#a3e635') }
  },
  // Elle marche vers la base de données : la commande dangereuse.
  bomb(g, f) {
    const d = f === 1 ? 1 : 0, c = f === 2 ? '#7f1d1d' : '#30304d'
    feet(g, f, 15, 28, '#ef4444'); oval(g, 25, 24 + d, 14, 14, c); oval(g, 19, 17 + d, 4, 3, shade(c, 0.35)); g.rect(21, 7 + d, 8, 5, '#64748b'); stroke(g, 25, 7 + d, 32, 2 + d, 2, '#d6b98c')
    oval(g, 34, 2 + d, 2, 2, f % 2 ? '#f97316' : GOLD)
    oval(g, 21, 24 + d, 9, 7, '#f1f5f9'); g.rect(16, 29 + d, 11, 4, '#f1f5f9'); for (const x of [18, 21, 24]) g.vline(x, 30 + d, 3, INK); if (f === 3) { eye(g, 15, 21 + d, true); eye(g, 23, 21 + d, true) } else { oval(g, 17, 23 + d, 2.4, 2.6, INK); oval(g, 25, 23 + d, 2.4, 2.6, INK); g.set(17, 23 + d, '#ef4444'); g.set(25, 23 + d, '#ef4444') } g.set(21, 27 + d, INK)
  },
  // Le tanuki part avec la clé.
  thief(g, f) {
    const c = '#8b6b52', d = f === 1 ? 1 : 0
    feet(g, f, 16, 27, '#4a3426'); stroke(g, 34, 34, 43, 27 + d, 5, c); g.rect(39, 26 + d, 4, 3, INK); oval(g, 25, 30 + d, 9, 8, c); oval(g, 23, 31 + d, 5, 6, '#e8d5bd')
    oval(g, 36, 17 + d, 8, 9, '#c9b28a'); g.rect(33, 7 + d, 5, 3, '#a68d62'); g.rect(33, 16 + d, 6, 1, GOLD); g.rect(35, 14 + d, 2, 6, GOLD)
    oval(g, 22, 17 + d, 12, 9, c); oval(g, 13, 8 + d, 3, 3, c); oval(g, 30, 8 + d, 3, 3, c); g.rect(11, 15 + d, 20, 5, INK); if (f === 3) { g.hline(14, 17 + d, 4, W); g.hline(23, 17 + d, 4, W) } else { g.rect(14, 16 + d, 3, 3, W); g.rect(23, 16 + d, 3, 3, W); g.rect(14, 17 + d, 1, 2, INK); g.rect(23, 17 + d, 1, 2, INK) }
    oval(g, 18, 23 + d, 4, 2.4, '#e8d5bd'); g.rect(16, 21 + d, 3, 2, INK)
    if (f !== 3) { const y = f === 2 ? 20 : 27; stroke(g, 17, 29, 9, y + 1, 3, c); oval(g, 6, y - 2, 3, 3, GOLD); g.set(6, y - 2, INK); g.vline(6, y + 1, 6, GOLD); g.hline(6, y + 4, 3, GOLD); g.hline(6, y + 6, 3, GOLD) }
  },
  // Il s'envole avec une carte d'identité.
  crow(g, f) {
    const y = f === 1 ? 20 : 17, c = '#2b3350'
    stroke(g, 34, y + 3, 44, y + 8, 5, c); oval(g, 26, y + 2, 11, 8, c); oval(g, 16, y - 5, 7, 7, c); stroke(g, 28, y, f === 1 ? 36 : 33, f === 1 ? y - 15 : y + 13, 7, '#475a8c'); stroke(g, 32, y, f === 1 ? 42 : 39, f === 1 ? y - 11 : y + 10, 4, c)
    g.rect(6, y - 5, 5, 3, '#f59e0b'); if (f === 2) g.rect(6, y - 1, 5, 2, '#f59e0b'); eye(g, 13, y - 8, f === 3); g.vline(22, y + 9, 4, '#f59e0b'); g.vline(27, y + 9, 4, '#f59e0b')
    if (f !== 3) { g.rect(15, y + 13, 19, 12, W); g.rect(17, y + 15, 6, 7, '#93c5fd'); oval(g, 20, y + 18, 1.6, 1.8, '#f6c9a3'); g.hline(25, y + 16, 7, '#7c3aed'); g.hline(25, y + 19, 7, '#94a3b8'); g.hline(25, y + 21, 5, '#94a3b8') }
  },
  // Il creuse un tunnel pour sortir : le canal caché.
  worm(g, f) {
    const c = '#ec5fa0', up = f === 2 ? 0 : f === 1 ? 6 : 3
    oval(g, 25, 39, 19, 4, '#7a4a2b'); oval(g, 25, 38, 13, 2.4, '#3a2114')
    g.rect(16, 12 + up, 18, 27 - up, c); oval(g, 25, 12 + up, 9, 9, c); for (let y = 22 + up; y < 38; y += 5) g.hline(16, y, 18, shade(c, -0.22)); g.vline(32, 12 + up, 26 - up, shade(c, -0.14)); g.vline(18, 9 + up, 8, shade(c, 0.4))
    eye(g, 18, 9 + up, f === 3); eye(g, 26, 9 + up, f === 3); teeth(g, 19, 16 + up, 10, f === 2 ? 6 : 3)
    g.rect(14, 2 + up, 21, 4, '#fbbf24'); oval(g, 25, 2 + up, 8, 4, '#fbbf24'); oval(g, 22, 1 + up, 2, 2, W)
    for (const [x, y] of [[9, 35], [40, 34], [6, 38]]) g.rect(x, y - (f % 2), 3, 3, '#7a4a2b')
  },
  // Il avale les pièces en tournant en rond : la boucle de coûts.
  glutton(g, f) {
    const c = '#f2a21b', open = f === 2 ? 11 : f === 1 ? 7 : 4, d = f === 3 ? 1 : 0
    feet(g, f, 14, 29, '#a2560b'); oval(g, 25, 23 + d, 17, 16, c); oval(g, 25, 23 + d, 13, 12, shade(c, 0.22)); for (let a = 0; a < 12; a++) g.set(Math.round(25 + Math.cos(a / 1.91) * 15), Math.round(23 + d + Math.sin(a / 1.91) * 14), shade(c, -0.25))
    eye(g, 15, 13 + d, f === 3, 4, 5); eye(g, 26, 13 + d, f === 3, 4, 5); teeth(g, 14, 24 + d, 18, open)
    g.rect(37, 20, 6, 2, shade(c, -0.25)); if (f < 3) { oval(g, 5, 27 - f * 3, 3, 4, GOLD); g.vline(5, 25 - f * 3, 4, '#a2560b') }
  },
}
export function drawFoe(k: Foe, f: number): Grid { const g = new Grid(FOE_CELL.w, FOE_CELL.h); draw[k](g, f); g.outline(); return g }
export function drawFoeSheet(k: Foe): Grid { const s = new Grid(FOE_CELL.w * FOE_FRAMES.length, FOE_CELL.h); FOE_FRAMES.forEach((_, i) => s.blit(drawFoe(k, i), i * FOE_CELL.w, 0)); return s }
export { FOES }
