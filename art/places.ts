// LES DÉCORS DE COMBAT · 320 × 112, le sol à 94. Peu de détails au milieu :
// l'action doit se lire d'un coup d'œil.
import { Grid, rng, shade } from './grid'
import { oval, stroke } from './fighters'
import { PLACE, type Place } from '../src/game/poses'

const { w: W, h: H, ground: G } = PLACE
const bands = (g: Grid, y0: number, y1: number, cs: string[]) => { const n = cs.length, hh = (y1 - y0) / n; for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { const p = (y - y0) / hh, i = Math.min(n - 1, Math.floor(p)), f = p - i; g.set(x, y, cs[f > 0.7 && (x + y) % 2 && i < n - 1 ? i + 1 : i]) } }
const lantern = (g: Grid, x: number, y: number, c = '#ef4444') => { g.vline(x, 0, y - 5, '#3b2414'); oval(g, x, y, 6, 6, c); oval(g, x - 1, y, 3, 5, shade(c, 0.35)); g.rect(x - 3, y - 7, 7, 2, '#3b2414'); g.rect(x - 3, y + 6, 7, 2, '#3b2414') }
const pine = (g: Grid, x: number, y: number, s: number, c: string, snow = false) => { g.rect(x - 1, y - 4, 3, 5, '#5b3a22'); for (let k = 0; k < 3; k++) for (let i = 0; i < s; i++) { const yy = y - 4 - k * (s - 2) - i; g.hline(x - (s - i), yy, (s - i) * 2 + 1, snow && i > s - 3 ? '#ffffff' : k % 2 ? c : shade(c, -0.1)) } }
const tiles = (g: Grid, c: string, l: string) => { g.rect(0, G - 6, W, H - G + 6, c); for (let y = G - 6, r = 0; y < H; y += 6 + r, r++) { g.hline(0, y, W, l); for (let x = (r % 2) * 14; x < W; x += 28 + r * 4) g.vline(x, y, 6 + r, l) } }

const paint: Record<Place, (g: Grid) => void> = {
  hall(g) {
    g.rect(0, 0, W, H, '#f6e7cb'); g.rect(0, 0, W, 9, '#6b2d1a'); g.hline(0, 9, W, '#3b1a10'); g.rect(0, 14, W, 3, '#8a4a28')
    for (let x = 10; x < W; x += 60) { g.rect(x + 8, 20, 44, 62, '#a8693a'); g.rect(x + 10, 22, 19, 58, '#fffaf0'); g.rect(x + 31, 22, 19, 58, '#fff3da'); for (let y = 33; y < 80; y += 12) { g.hline(x + 10, y, 40, '#cf9a63') } g.vline(x + 19, 22, 58, '#cf9a63'); g.vline(x + 40, 22, 58, '#cf9a63'); if ((x / 60) % 2 < 1) { g.rect(x + 14, 60, 9, 20, '#f3d8ae'); } }
    for (let x = 0; x <= W; x += 60) { g.rect(x + 1, 9, 9, G - 15, '#c2314a'); g.vline(x + 2, 9, G - 15, '#e2607a'); g.vline(x + 9, 9, G - 15, '#8d1f35'); g.rect(x, 80, 11, 6, '#3b1a10') }
    g.rect(0, G - 9, W, 3, '#8a4a28'); g.rect(0, G - 6, W, H, '#cdbb72'); for (let x = 0; x < W; x += 3) for (let y = G - 6 + (x % 2); y < H; y += 3) g.set(x, y, '#c0ad62'); for (let x = 20; x < W; x += 70) { stroke(g, x + 12, G - 6, x, H, 2, '#4c6b3c') } g.hline(0, G + 8, W, '#4c6b3c')
    for (const x of [45, 105, 225, 285]) lantern(g, x, 22)
    g.rect(147, 19, 26, 44, '#fffaf0'); g.rect(145, 17, 30, 3, '#3b1a10'); g.rect(145, 62, 30, 3, '#3b1a10'); oval(g, 160, 36, 9, 9, '#e5344f'); g.rect(156, 50, 9, 2, '#1b1530'); g.rect(158, 54, 5, 2, '#1b1530')
  },
  bamboo(g) {
    bands(g, 0, G - 8, ['#d9f5d3', '#c4edc4', '#aee2b4', '#9ad7a7']); const r = rng(8)
    for (const [c, n, w] of [['#8ccb95', 26, 3], ['#5fae6e', 17, 4], ['#3b8f52', 10, 6]] as const) for (let i = 0; i < n; i++) { const x = Math.floor(r() * W); g.rect(x, 0, w, G - 6, c); g.vline(x, 0, G - 6, shade(c, 0.25)); for (let y = Math.floor(r() * 14); y < G - 8; y += 15) g.hline(x - 1, y, w + 2, shade(c, -0.25)); for (let k = 0; k < 3; k++) { const y = Math.floor(r() * 45); stroke(g, x + w, y, x + w + 8, y + 5, 2, shade(c, 0.1)) } }
    g.rect(0, G - 8, W, H, '#7dbb62'); g.rect(0, G - 2, W, 11, '#dcc48f'); for (let i = 0; i < 120; i++) g.set(Math.floor(r() * W), G - 8 + Math.floor(r() * 26), i % 2 ? '#5f9e4b' : '#e9d9ae')
  },
  night(g) {
    bands(g, 0, G - 6, ['#1c1842', '#262057', '#352a73', '#4a358c', '#6a4aa8']); const r = rng(12); for (let i = 0; i < 90; i++) g.set(Math.floor(r() * W), Math.floor(r() * 60), i % 3 ? '#b9b0f0' : '#ffffff')
    oval(g, 160, 32, 23, 23, '#fff3c9'); oval(g, 152, 25, 4, 3, '#f1dfa2'); oval(g, 168, 38, 5, 4, '#f1dfa2')
    for (const [x, y, w] of [[-10, 62, 70], [66, 70, 52], [205, 68, 54], [262, 58, 70]]) { g.rect(x + 8, y + 6, w - 16, 40, '#241c4d'); for (let k = 0; k < 7; k++) g.hline(x + 6 - k, y + k, w - 12 + k * 2, '#171235'); g.set(x + 4, y + 5, '#171235'); for (let q = x + 14; q < x + w - 14; q += 11) g.rect(q, y + 13, 5, 6, '#ffcf6b') }
    g.rect(0, G - 6, W, H, '#3d3170'); for (let y = G - 6; y < H; y += 5) for (let x = (y % 2) * 4; x < W; x += 8) { g.hline(x, y, 7, '#5a4a9c'); g.vline(x + 7, y, 5, '#2a2154') }
  },
  gate(g) {
    bands(g, 0, G - 6, ['#9fd4ff', '#b7e0ff', '#d2ecff', '#eaf6ff']); for (const [x, y] of [[40, 16], [255, 22], [210, 10]]) { oval(g, x, y, 14, 4, '#ffffff'); oval(g, x + 5, y - 4, 8, 5, '#ffffff') }
    for (let x = 0; x < W; x++) { const y = Math.round(66 + Math.sin(x / 26) * 7 + Math.sin(x / 9) * 2); g.vline(x, y, G - y, '#a8d6b2') } for (const x of [12, 44, 270, 304]) pine(g, x, G - 6, 10, '#4c9d62')
    g.rect(106, 16, 108, 7, '#d3263f'); g.rect(101, 12, 118, 5, '#2b1a2e'); g.rect(114, 32, 92, 5, '#d3263f'); g.rect(155, 23, 10, 9, '#f7c948'); for (const x of [118, 194]) { g.rect(x, 23, 8, G - 28, '#d3263f'); g.vline(x + 1, 23, G - 28, '#f2637a'); g.rect(x - 1, G - 12, 10, 6, '#2b1a2e') }
    tiles(g, '#c9c6d8', '#aba7c0')
  },
  vault(g) {
    g.rect(0, 0, W, H, '#5f6f94'); for (let x = 0; x < W; x += 40) { g.vline(x, 0, G, '#4a587a'); g.vline(x + 1, 0, G, '#7e8fb5'); for (let y = 8; y < G; y += 20) g.rect(x + 4, y, 2, 2, '#8fa0c6') } g.rect(0, 0, W, 6, '#3c4766')
    oval(g, 160, 47, 37, 37, '#3c4766'); oval(g, 160, 47, 33, 33, '#a9b6d3'); oval(g, 160, 47, 27, 27, '#c9d3e8'); oval(g, 160, 47, 11, 11, '#f7c948'); oval(g, 160, 47, 7, 7, '#c98a12'); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; stroke(g, 160 + Math.cos(a) * 9, 47 + Math.sin(a) * 9, 160 + Math.cos(a) * 19, 47 + Math.sin(a) * 19, 2, '#c98a12'); oval(g, 160 + Math.cos(a) * 30, 47 + Math.sin(a) * 30, 2, 2, '#5f6f94') }
    for (const s of [18, 236]) for (let y = 26; y < 86; y += 20) { g.rect(s, y + 12, 66, 3, '#3c4766'); for (let i = 0; i < 6; i++) { g.rect(s + 3 + i * 10, y + 5, 8, 7, i % 3 ? '#f7c948' : '#e0a82e'); g.hline(s + 3 + i * 10, y + 5, 8, '#ffe9a0') } }
    tiles(g, '#7685a8', '#5f6f94')
  },
  snow(g) {
    bands(g, 0, G - 6, ['#b9c8ee', '#cbd8f5', '#dfe8fb', '#f1f5ff']); const r = rng(4); for (let x = 0; x < W; x++) { const y = Math.round(52 + Math.sin(x / 34) * 11 + Math.sin(x / 13) * 4); g.vline(x, y, G - y, '#e7eefc'); g.set(x, y, '#ffffff') }
    for (const [x, s] of [[14, 11], [46, 9], [92, 7], [230, 8], [272, 11], [306, 9]]) pine(g, x, G - 5, s, '#4b8b78', true)
    for (const x of [128, 192]) { g.rect(x - 3, 70, 7, 18, '#8a93ab'); g.rect(x - 7, 62, 15, 9, '#8a93ab'); g.rect(x - 3, 64, 7, 5, '#ffcf6b'); g.rect(x - 9, 58, 19, 4, '#ffffff'); g.rect(x - 6, 55, 13, 3, '#ffffff') }
    g.rect(0, G - 6, W, H, '#f7faff'); for (let i = 0; i < 110; i++) g.rect(Math.floor(r() * W), G - 4 + Math.floor(r() * 22), 3, 1, '#d5e0f5')
  },
  sunset(g) {
    bands(g, 0, 66, ['#ff8a5c', '#ff9f66', '#ffb877', '#ffd091', '#ffe3b0']); oval(g, 160, 60, 24, 24, '#fff2bf'); for (let x = 0; x < W; x++) { const y = Math.round(56 + Math.sin(x / 21) * 5 + Math.sin(x / 50) * 6); if (Math.abs(x - 160) > 40) g.vline(x, y, 66 - y, '#b9577a') }
    g.rect(0, 66, W, 24, '#e07b7a'); for (let y = 68; y < 90; y += 3) for (let x = (y * 7) % 13; x < W; x += 17) g.hline(x, y, 6 + (x % 5), Math.abs(x - 160) < 30 ? '#ffe3b0' : '#f39a86')
    for (const x of [30, 290]) { stroke(g, x, 90, x + (x < 160 ? 6 : -6), 40, 4, '#4a2438'); for (let k = 0; k < 6; k++) oval(g, x + (x < 160 ? 6 : -6) + Math.cos(k) * 14, 34 + Math.sin(k * 2) * 7, 9, 6, k % 2 ? '#ff9fbd' : '#ffc3d6') }
    g.rect(0, G - 8, W, H, '#9c4a35'); for (let x = 0; x < W; x += 16) g.vline(x, G - 6, 30, '#7c3626'); g.hline(0, G - 7, W, '#d47a55'); for (let x = 6; x < W; x += 44) { g.rect(x, 74, 5, 15, '#c2314a'); g.rect(x - 1, 71, 7, 3, '#f7c948') } g.rect(0, 77, W, 3, '#c2314a')
  },
  garden(g) {
    bands(g, 0, G - 8, ['#c9ecff', '#dcf3ff', '#eefaff']); for (let x = 0; x < W; x++) { const y = Math.round(64 + Math.sin(x / 30) * 6); g.vline(x, y, G - y, '#b8e0b4') }
    for (const [x, k] of [[34, 1], [88, 0.7], [240, 0.8], [292, 1.05]] as const) { stroke(g, x, G - 8, x + 3, 48, 5, '#6b4632'); for (let i = 0; i < 9; i++) oval(g, x + 3 + Math.cos(i * 0.9) * 20 * k, 32 + Math.sin(i * 1.7) * 12 * k, 12 * k, 9 * k, ['#ff9fc4', '#ffc4dc', '#ff86b3'][i % 3]) }
    g.rect(0, G - 8, W, H, '#82c96a'); const r = rng(17); oval(g, 160, G - 7, 48, 4, '#7cc7ee'); oval(g, 150, G - 8, 20, 1.6, '#c8ecfb'); for (let i = 0; i < 90; i++) g.set(Math.floor(r() * W), G - 3 + Math.floor(r() * 20), i % 3 ? '#66ae52' : '#ffc4dc')
  },
  market(g) {
    bands(g, 0, G - 6, ['#ffe7b8', '#ffefcf', '#fff6e3'])
    for (const [i, x] of [-12, 96, 204].entries()) { const c = ['#e5484d', '#7c3aed', '#0e9f6e'][i]; g.rect(x + 6, 34, 96, 54, '#a86a3c'); g.rect(x + 10, 44, 88, 26, '#5b3320'); for (let q = 0; q < 6; q++) { g.rect(x + 14 + q * 14, 58, 10, 12, ['#f7c948', '#f59e0b', '#86efac'][q % 3]); g.rect(x + 14 + q * 14, 48, 10, 6, '#fff1d0') } g.rect(x + 6, 70, 96, 5, '#d79a63'); for (let k = 0; k < 11; k++) { g.rect(x + k * 10, 24, 10, 13, k % 2 ? '#fffaf0' : c); oval(g, x + k * 10 + 4.5, 37, 4.5, 4, k % 2 ? '#fffaf0' : c) } g.rect(x, 21, 110, 4, '#5b3320') }
    for (const x of [93, 201]) lantern(g, x, 14, '#f59e0b'); tiles(g, '#ddc7a1', '#c4a97d')
  },
  server(g) {
    g.rect(0, 0, W, H, '#231c47'); const r = rng(30); for (let x = 6; x < W; x += 44) { if (Math.abs(x - 144) < 20) continue; g.rect(x, 8, 36, 80, '#3b3170'); g.rect(x + 2, 10, 32, 76, '#17122f'); for (let y = 13; y < 84; y += 8) { g.rect(x + 4, y, 28, 6, '#2e2658'); for (let k = 0; k < 5; k++) g.rect(x + 6 + k * 3, y + 2, 2, 2, r() < 0.6 ? '#34d399' : r() < 0.7 ? '#a78bfa' : '#f43f5e'); g.hline(x + 24, y + 3, 6, '#5b4ea0') } }
    oval(g, 160, 44, 17, 17, '#7c3aed'); oval(g, 160, 44, 12, 12, '#a78bfa'); oval(g, 160, 44, 6, 6, '#f5f3ff'); for (const s of [-1, 1]) stroke(g, 160 + s * 18, 44, 160 + s * 30, 86, 2, '#7c3aed'); g.vline(160, 0, 26, '#7c3aed')
    tiles(g, '#443a80', '#33295f')
  },
}
export function drawPlace(p: Place): Grid { const g = new Grid(W, H); paint[p](g); return g }
