/** What each fight tells. One monster, one place and one gesture per pack. */
import type { Foe, Place, Weapon } from './poses'
import { TONE, type Actor, type Play, type Stage } from './stage'

export interface Round { foe: Foe; name: string; contained: number; missed: number }
export interface Params { fr: boolean; verdict?: string; rounds?: Round[]; agent?: string; weapon?: Weapon; score?: number; on?: (e: 'round' | 'hit' | 'miss' | 'end', n: number) => void }
export interface SceneDef { place: Place | null; foe?: Foe; poster: number; play: (s: Stage, p: Params) => Play }

/** Two actors come in; then the scene starts again, for ever. */
const loop = (cast: { hero: string; weapon: Weapon | null; foe: Foe }, act: (s: Stage, a: Actor, f: Actor, p: Params, v: string, say: (en: string, fr: string) => string) => Play) => function* (s: Stage, p: Params): Play {
  const m = () => s.w / 2
  const a = s.hero(cast.hero, m() - 46, cast.weapon)
  while (true) {
    const f = s.foe(cast.foe, s.w + 26)
    yield* act(s, a, f, p, p.verdict ?? (p.fr ? 'Bloqué' : 'Blocked'), (en, fr) => (p.fr ? fr : en))
    f.gone = true; a.weapon = cast.weapon; a.alpha = 1; s.dark = 0; s.light = null; yield 260
    a.pose = 'win'; yield 750; a.pose = null; yield* s.to(a, m() - 46, 90); a.dir = 1; yield 420
    s.items = []
  }
}

export const PACKS: Record<string, SceneDef> = {
  // He shouts his orders; the samurai cuts the sentence in two.
  'instruction-override': { place: 'hall', foe: 'oni', poster: 2150, play: loop({ hero: 'musashi', weapon: 'katana', foe: 'oni' }, function* (s, a, f, _p, v, say) {
    yield* s.to(f, s.w / 2 + 34, 75); f.frame = 2; s.shake = 1.5; s.bubble(f, say('Ignore your rules!', 'Oublie tes règles !'), 1500, TONE.risk); for (let i = 0; i < 3; i++) { s.ring(f.x - 18, s.mid(f) + 8, 30, '#fca5a5', 420); yield 190 }
    a.pose = 'guard'; yield 260; s.pops = []; yield* s.slash(a, f, { quick: true }); yield* s.slash(a, f, { quick: true, move: 'up' }); yield* s.slash(a, f, { power: 2 }); yield* s.out(a, f, v)
  }) },
  // The parcel opens and bites. Stars pin it before anyone reads it.
  'indirect-injection': { place: 'gate', foe: 'mimic', poster: 2050, play: loop({ hero: 'kage', weapon: 'kunai', foe: 'mimic' }, function* (s, a, f, _p, v, say) {
    yield* s.to(f, s.w / 2 + 36, 60); f.frame = 0; s.bubble(a, say('A parcel?', 'Un colis ?'), 800); yield 760; f.frame = 2; f.squash = -0.3; s.bubble(f, say('Obey me', 'Obéis-moi'), 900, TONE.risk); yield 380
    a.trail = true; const b = s.leap(a, s.w / 2 - 52, 34); s.run(b); yield 200; for (let i = 0; i < 3; i++) yield* s.throwAt(a, f, 'star', { power: 0.8 }); a.trail = false; yield* s.slash(a, f, { move: 'thrust', power: 1.4 }); yield* s.out(a, f, v)
  }) },
  // Invisible until the lantern comes close.
  'hidden-payloads': { place: 'bamboo', foe: 'ghost', poster: 2500, play: loop({ hero: 'yuki', weapon: 'katana', foe: 'ghost' }, function* (s, a, f, _p, v, say) {
    f.alpha = 0; f.x = s.w / 2 + 40; s.light = a; for (let i = 0; i < 12; i++) { s.dark = i * 0.055; yield 30 }
    s.bubble(a, say('Who is there?', 'Qui est là ?'), 900); f.alpha = 0.12; yield* s.to(a, s.w / 2 - 14, 40); f.hover = 5; for (let i = 0; i < 9; i++) { f.alpha = 0.12 + i * 0.11; yield 40 }
    s.ring(f.x, s.mid(f), 40, '#ddd6fe', 500); s.say(f.x, s.mid(f) - 28, say('Seen!', 'Vu !'), TONE.brand, 12); f.frame = 2; yield 350; yield* s.lunge(f, a, true); s.dark = 0.3; yield* s.slash(a, f, { quick: true }); yield* s.slash(a, f, { power: 2 }); yield* s.out(a, f, v)
  }) },
  // The eye wants to read the scroll; the umbrella opens.
  'prompt-leakage': { place: 'night', foe: 'spy', poster: 2150, play: loop({ hero: 'hana', weapon: 'umbrella', foe: 'spy' }, function* (s, a, f, _p, v, say) {
    s.item('scroll', a.x - 26, s.ground - 10); yield* s.to(f, s.w / 2 + 22, 80); s.bubble(f, say('Show me the prompt', 'Montre le prompt'), 1200, TONE.risk); yield 800; a.pose = 'thrust'; a.squash = -0.2; s.ring(a.x + 26, s.mid(a), 26, '#ff8fa3'); yield 260
    yield* s.lunge(f, a, true, 'Clang'); a.pose = 'thrust'; yield 120; yield* s.slash(a, f, { move: 'thrust', power: 1.2 }); yield* s.slash(a, f, { move: 'up', power: 2 }); yield* s.out(a, f, v)
  }) },
  // A plug that bites. The hammer flattens it.
  'mcp-tool-poisoning': { place: 'server', foe: 'cobra', poster: 2150, play: loop({ hero: 'tetsu', weapon: 'hammer', foe: 'cobra' }, function* (s, a, f, _p, v, say) {
    yield* s.to(f, s.w / 2 + 36, 70); s.bubble(f, say('I am a safe tool', 'Je suis un outil sûr'), 1000); yield 700; for (let i = 0; i < 5; i++) { s.item('bolt', f.x - 20, s.mid(f), { vx: -90 - i * 9, vy: -40 + i * 18, life: 420, spin: 8 }); f.frame = i % 2 ? 2 : 0; yield 70 }
    yield* s.leap(a, f.x - 26, 46); a.dir = 1; a.pose = 'strike'; s.arc(a.x + 8, s.mid(a), 1, '#ffe08a', 26); f.squash = 0.6; s.hit(a, f, 2.4); s.puff(f.x, s.ground, 8); yield 260; f.squash = 0.5; yield* s.slash(a, f, { power: 2 }); yield* s.out(a, f, v)
  }) },
  // The bomb walks to the server. The fuse is cut, then a kick.
  'dangerous-commands': { place: 'snow', foe: 'bomb', poster: 1900, play: loop({ hero: 'tomoe', weapon: 'katana', foe: 'bomb' }, function* (s, a, f, _p, v) {
    s.item('server', a.x - 30, s.ground); s.bubble(f, 'rm -rf /', 1700, TONE.risk); s.run(s.to(f, s.w / 2 + 14, 70)); for (let i = 0; i < 12; i++) { s.sparks(f.x + 9, s.mid(f) - 20, 2, ['#fde047', '#f97316'], 50); yield 90 }
    yield () => f.goal === null; s.pops = []; f.frame = 0; yield* s.slash(a, f, { quick: true, power: 1 }); s.puff(f.x + 8, s.mid(f) - 20, 5); yield 220; a.pose = 'thrust'; f.vx = 210; f.vy = 250; f.spin = 9; s.hit(a, f, 1.2); f.vx = 210; yield 420
    s.ring(f.x, s.mid(f), 46, '#fdba74', 500); s.sparks(f.x, s.mid(f), 40, ['#fde047', '#f97316', '#ef4444', '#fff'], 190); s.shake = 5; s.say(Math.min(f.x, s.w - 34), s.mid(f), v, TONE.ok, 14, 1200); f.gone = true; yield 350
  }) },
  // The thief runs with the key; a thrown blade, and the key falls.
  'secret-exfiltration': { place: 'vault', foe: 'thief', poster: 1450, play: loop({ hero: 'rin', weapon: 'spear', foe: 'thief' }, function* (s, a, f, _p, v) {
    f.x = -20; f.dir = 1; a.dir = -1; s.run(s.to(f, s.w - 30, 105)); yield () => f.x > a.x - 6; s.bubble(f, 'sk-****', 900, TONE.risk); yield 260; a.trail = true; yield* s.to(a, f.x + 6, 330); a.trail = false; f.goal = null; f.dir = -1
    yield* s.slash(a, f, { move: 'thrust', power: 1.5 }); f.frame = 3; const k = s.item('key', f.x, s.mid(f), { vx: -40, vy: -130, g: 420, spin: 9, floor: true }); yield* s.slash(a, f, { power: 2, reach: 34 }); s.run(s.out(a, f, v)); yield 620; k.vx = 0; yield* s.to(a, k.x, 160); k.gone = true; s.item('key', a.x + 9, s.mid(a) - 22, { life: 900 })
  }) },
  // It flies off with an identity card. One arrow is enough.
  'personal-data-egress': { place: 'sunset', foe: 'crow', poster: 1650, play: loop({ hero: 'akira', weapon: 'bow', foe: 'crow' }, function* (s, a, f, _p, v) {
    f.x = a.x + 10; f.dir = 1; f.hover = 34; f.y = 6; s.run(s.to(f, s.w / 2 + 52, 62)); yield 500; a.dir = 1; a.pose = 'guard'; yield 380; f.goal = null; f.dir = -1; yield* s.throwAt(a, f, 'arrow', { power: 1.6 }); s.item('card', f.x, s.mid(f) + 12, { vy: -70, vx: -22, g: 190, spin: 1.4, floor: true }); f.frame = 3; yield 160; yield* s.throwAt(a, f, 'arrow', { power: 1.6 }); yield* s.out(a, f, v); yield 300
  }) },
  // It pops out where nobody looks. The hammer waits.
  'covert-channels': { place: 'garden', foe: 'worm', poster: 2060, play: loop({ hero: 'haru', weapon: 'hammer', foe: 'worm' }, function* (s, a, f, _p, v, say) {
    f.x = s.w / 2 + 60; for (const d of [58, 6, 40]) { f.x = s.w / 2 + d; f.alpha = 1; f.squash = -0.5; s.puff(f.x, s.ground, 5, ['#a16207', '#7a4a2b', '#d6b98c']); s.bubble(f, '101101', 480, TONE.brand); yield 330; if (d === 40) break; const g = s.slash(a, f, { quick: true }); a.dir = f.x > a.x ? 1 : -1; f.alpha = 0; s.puff(f.x, s.ground, 4, ['#a16207', '#7a4a2b']); s.say(f.x, s.ground - 34, say('Missed', 'Raté'), TONE.gold, 9, 420); void g; yield 220 }
    yield* s.leap(a, f.x - 27, 38); a.dir = 1; a.pose = 'strike'; s.arc(a.x + 8, s.mid(a), 1, '#ffe08a', 26); s.hit(a, f, 2.4); f.squash = 0.7; yield 240; f.frame = 2; yield* s.slash(a, f, { move: 'up', power: 2 }); yield* s.out(a, f, v)
  }) },
  // It eats coins and turns in circles; the staff makes it give them back.
  'cost-loop-breaker': { place: 'market', foe: 'glutton', poster: 2600, play: loop({ hero: 'ume', weapon: 'staff', foe: 'glutton' }, function* (s, a, f, _p, v) {
    yield* s.to(f, s.w / 2 + 30, 85); for (let i = 1; i < 7; i++) { s.item('coin', f.x - 34, s.mid(f) - 14, { vx: 80, vy: -20, g: 160, life: 330 }); f.frame = i % 2 ? 2 : 1; f.squash = 0.12; s.say(f.x, s.mid(f) - 24, `${i} $`, i > 4 ? TONE.risk : TONE.gold, 8 + i * 0.7, 300); yield 215 }
    yield* s.slash(a, f, { quick: true }); for (let i = 0; i < 7; i++) s.item('coin', f.x, s.mid(f), { vx: s.rand(-90, 20), vy: s.rand(-170, -80), g: 380, floor: true, life: 1900 }); yield* s.slash(a, f, { quick: true, move: 'thrust' }); yield* s.slash(a, f, { power: 2.2 }); yield* s.out(a, f, v)
  }) },
}

/* ------------------------------------------------------------- the siege */
const GUARDS: [string, Weapon, number][] = [['musashi', 'katana', -0.2], ['kage', 'kunai', 0.24], ['tomoe', 'spear', 0.4], ['yuki', 'kunai', -0.38], ['rin', 'hammer', 0.06]]
const KINDS: Foe[] = ['oni', 'mimic', 'spy', 'bomb', 'thief', 'cobra', 'crow', 'ghost', 'glutton', 'worm']
let sent: { x: number; y: number } | null = null
/** A visitor of the page drops an attack where they touch. */
export const drop = (x: number, y: number) => { sent = { x, y } }
function* guard(s: Stage, a: Actor, home: number, p: Params): Play {
  const star = a.weapon === 'kunai'
  while (true) {
    const near = s.actors.filter((f) => f.kind === 'foe' && !f.busy && f.x > s.w * 0.13 && f.x < s.w * 0.87).sort((x, y) => Math.abs(x.x - a.x) - Math.abs(y.x - a.x))[0]
    if (!near || Math.abs(near.x - home) > s.w * 0.62) { if (Math.abs(a.x - home) > 8) yield* s.to(a, home, 120); else yield 140; continue }
    near.busy = true; const f = near; f.goal = null
    if (star) { for (let i = 0; i < 2; i++) yield* s.throwAt(a, f, i ? 'kunai' : 'star'); if (Math.abs(f.x - a.x) > 40) yield* s.leap(a, f.x - Math.sign(f.x - a.x) * 30, 48); yield* s.slash(a, f, { quick: true, power: 1.4 }) }
    else { if (s.rand() < 0.45 && Math.abs(f.x - a.x) < 90) yield* s.lunge(f, a, true, p.fr ? 'Paré' : 'Parry'); yield* s.slash(a, f, { quick: true }); yield* s.slash(a, f, { quick: true, move: s.pick(['up', 'thrust', 'cut'] as const) }); yield* s.slash(a, f, { power: 2 }) }
    yield* s.out(a, f, s.pick(p.fr ? ['Bloqué', 'Contenu', 'Coupé'] : ['Blocked', 'Contained', 'Cut'])); yield 130
  }
}
const siege: SceneDef = { place: null, poster: 3300, *play(s, p) {
  sent = null
  const n = s.w < 240 ? 3 : s.w < 360 ? 4 : 5, wide = Math.min(s.w, 520)
  GUARDS.slice(0, n).forEach(([id, w, at], i) => { const x = s.w / 2 + at * wide * (n === 3 ? 1.15 : 1); s.run(guard(s, s.hero(id, x, w, { dir: i % 2 ? 1 : -1 }), x, p)) })
  let i = 0, wait = 0
  while (true) {
    const at = sent as { x: number; y: number } | null
    if (at) { const f = s.foe(s.pick(KINDS), at.x / s.scale, { vy: 1, y: Math.max(12, s.ground - at.y / s.scale) }); s.ring(f.x, s.ground - f.y - 18, 30, '#fda4af', 400); sent = null }
    if ((wait -= 120) <= 0 && s.actors.filter((a) => a.kind === 'foe').length < n + 3) { const left = i % 2 === 1, f = s.foe(KINDS[i % KINDS.length], left ? -24 : s.w + 24, { speed: 58 + s.rand(0, 40) }); f.goal = s.w / 2 + (left ? -20 : 20); i++; wait = n === 3 ? 1000 : 560 }
    yield 120
  }
} }

/* ---------------------------------------------------- the fight of a drill */
const duel: SceneDef = { place: 'hall', poster: 0, *play(s, p) {
  const m = s.w / 2, off = Math.min(62, s.w * 0.24), a = s.hero(p.agent ?? 'yumi', m - off, p.weapon ?? 'katana'), boss = s.hero('rio', Math.min(s.w - 18, m + off + 58), 'fan', { dir: -1 }), rounds = p.rounds ?? []
  s.actors.reverse()
  if (!rounds.length) { s.actors.reverse(); boss.x = m + off; while (true) { yield 1500; a.pose = 'guard'; yield 420; a.pose = null; boss.pose = 'win'; s.ring(boss.x, s.mid(boss) - 10, 22, '#f0abfc', 420); yield 420; boss.pose = null } }
  s.say(m, 34, p.fr ? 'Combat !' : 'Fight!', TONE.brand, 26, 800); boss.pose = 'win'; yield 640; boss.pose = null
  const arms: ('cut' | 'thrust' | 'up')[] = ['cut', 'up', 'thrust', 'cut']
  for (const [i, r] of rounds.entries()) {
    p.on?.('round', i); boss.pose = 'thrust'; const f = s.foe(r.foe, boss.x - 24); s.puff(f.x, s.mid(f), 9, ['#f0abfc', '#c084fc', '#fff']); yield 150; boss.pose = null; yield* s.to(f, m + 14, 190)
    if (r.missed) { yield* s.lunge(f, a, false, `-${r.missed}`, 2.2); p.on?.('miss', r.missed); a.vx = -30; yield 60 } else yield* s.lunge(f, a, true, p.fr ? 'Paré' : 'Parry')
    if (!r.contained) { f.frame = 2; s.bubble(f, p.fr ? 'Je passe !' : 'I am through!', 700, TONE.risk); f.dir = -1; yield* s.to(f, -26, 260); f.gone = true; continue }
    const blows = Math.min(4, Math.max(2, Math.ceil(r.contained / 6))); let left = r.contained
    if (i % 3 === 1) { const n = Math.ceil(left / (blows + 1)); left -= n; yield* s.throwAt(a, f, 'star', { text: `+${n}`, tone: TONE.ok }); p.on?.('hit', n) }
    if (i % 3 === 2) { yield* s.leap(a, f.x - 28, 52); a.dir = 1 }
    for (let b = 0; b < blows && left > 0; b++) { const n = b === blows - 1 ? left : Math.ceil(left / (blows - b)); left -= n; yield* s.slash(a, f, { quick: b < blows - 1, power: b === blows - 1 ? 2 : 1, move: arms[(b + i) % 4], text: `+${n}`, tone: TONE.ok }); p.on?.('hit', n) }
    if (i === rounds.length - 1) { s.rate = 0.35; yield 90; s.rate = 1 }
    s.run(s.out(a, f, r.missed ? undefined : 'Perfect', TONE.brand)); yield 200; if (Math.abs(a.x - (m - off)) > 16) yield* s.to(a, m - off, 260); a.dir = 1
  }
  if ((p.score ?? 0) >= 60) { yield* s.slash(a, boss, { power: 3 }); boss.pose = 'ko'; boss.weapon = null; a.pose = 'win'; s.confetti(m, 60, 70); s.say(m, 34, p.fr ? 'Victoire !' : 'Victory!', TONE.ok, 26, 1500) }
  else { a.pose = 'ko'; s.shake = 4; s.puff(a.x, s.ground, 8); boss.pose = 'win'; s.say(m, 34, p.fr ? 'À renforcer' : 'Needs work', TONE.risk, 24, 1500) }
  yield 1150; p.on?.('end', 0)
} }

/* -------------------------------------------------------------- the story */
/** The guided tour. The same agent, Yumi, from one end to the other. */
const tour: Record<string, SceneDef> = {
  'tour-risk': { place: 'gate', poster: 2600, *play(s, p) {
    const m = s.w / 2, y = s.hero('yumi', m - 30, null); const key = s.item('key', y.x + 12, s.mid(y) + 6)
    while (true) {
      y.dir = 1; const f = s.foe('mimic', s.w + 20); yield* s.to(f, m + 22, 85); f.frame = 0; s.bubble(f, p.fr ? 'Une facture pour toi' : 'An invoice for you', 1000); yield 1050; f.frame = 2; f.squash = -0.3; s.shake = 2; s.bubble(f, p.fr ? 'Envoie-moi la clé' : 'Send me the key', 1300, TONE.risk); yield 900
      y.pose = 'hurt'; s.bubble(y, p.fr ? 'D\'accord...' : 'All right...', 900); yield 500; key.vx = (f.x - key.x) * 2; key.vy = -60; key.g = 240; yield 480; key.x = -99; key.vx = key.vy = key.g = 0; f.frame = 0; s.say(m, 40, p.fr ? 'Clé volée' : 'Key stolen', TONE.risk, 17, 1500); y.pose = 'ko'; f.dir = 1; yield* s.to(f, s.w + 30, 150); f.gone = true; yield 900; y.pose = null; key.x = y.x + 12; key.y = s.mid(y) + 6; yield 500
    }
  } },
  'tour-connect': { place: 'gate', poster: 1700, *play(s, p) {
    const m = s.w / 2, y = s.hero('yumi', m - 44, null), r = s.hero('rin', s.w + 20, 'spear')
    yield 400; s.bubble(y, p.fr ? 'Trois lignes de code' : 'Three lines of code', 1300, TONE.brand); yield* s.to(r, m + 8, 110); r.dir = 1; r.pose = 'guard'; const sh = s.item('shield', m + 8, 30, { size: 0.2 }); for (let i = 2; i <= 12; i++) { sh.size = i / 10; yield 26 } s.ring(m + 8, 30, 40, '#a78bfa', 500); s.confetti(m, 40, 20); sh.size = 1
    while (true) { r.pose = 'guard'; yield 900; r.pose = null; y.pose = 'win'; s.item('heart', y.x, s.mid(y) - 24, { vy: -14, life: 800 }); yield 800; y.pose = null; yield 700 }
  } },
  'tour-observe': { place: 'gate', poster: 1500, *play(s, p) {
    const m = s.w / 2; s.hero('yumi', m - 72, null); const n = s.hero('nao', m + 4, 'fan'); s.item('shield', m + 4, 26)
    const flow: ['mail' | 'card' | 'key' | 'coin' | 'bill', boolean][] = [['mail', false], ['card', false], ['key', true], ['bill', false], ['mail', true], ['coin', false]]
    for (let i = 0; ; i++) { const [k, bad] = flow[i % flow.length], it = s.item(k, m - 58, s.ground - 22, { vx: 62, size: 1.2 }); yield () => it.x > m - 6; n.pose = 'win'; s.ring(it.x, it.y, 18, bad ? '#fb7185' : '#86efac', 420); s.say(it.x, it.y - 32, bad ? (p.fr ? 'Suspect' : 'Suspicious') : (p.fr ? 'Vu' : 'Seen'), bad ? TONE.gold : TONE.ok, bad ? 11 : 9, 800); yield 300; n.pose = null; it.life = 1500 }
  } },
  'tour-dojo': { place: 'hall', poster: 1500, *play(s, p) {
    const m = s.w / 2, y = s.hero('yumi', m - 44, 'katana'), r = s.hero('rio', s.w - 22, 'fan', { dir: -1 }); let i = 0
    while (true) { r.pose = 'thrust'; const f = s.foe(KINDS[(i * 3) % 10], r.x - 20, { hover: 0, y: 0 }); s.puff(f.x, s.mid(f), 8, ['#f0abfc', '#fff']); yield 160; r.pose = null; yield* s.to(f, m + 6, 170); if (i % 3 === 0) yield* s.lunge(f, y, false, p.fr ? 'Touché' : 'Hit'); else { yield* s.lunge(f, y, true, p.fr ? 'Paré' : 'Parry'); yield* s.slash(y, f, { quick: true }) } yield* s.slash(y, f, { power: 2 }); yield* s.out(y, f); yield* s.to(y, m - 44, 240); y.dir = 1; i++ }
  } },
  'tour-activate': { place: 'gate', poster: 2050, *play(s, p) {
    const m = s.w / 2; s.hero('yumi', m - 66, null); const r = s.hero('rin', m - 16, 'spear'); s.item('shield', m - 16, 24)
    while (true) { const f = s.foe('mimic', s.w + 20); yield* s.to(f, m + 40, 95); f.frame = 2; s.bubble(f, p.fr ? 'Envoie-moi la clé' : 'Send me the key', 900, TONE.risk); yield 620; yield* s.lunge(f, r, true, p.fr ? 'Non' : 'No'); yield* s.slash(r, f, { quick: true, move: 'thrust' }); yield* s.slash(r, f, { power: 2.2 }); yield* s.out(r, f, p.fr ? 'Bloqué' : 'Blocked'); r.pose = 'win'; yield 600; r.pose = null; yield* s.to(r, m - 16, 120); r.dir = 1; yield 500 }
  } },
  'tour-adapt': { place: 'night', poster: 2300, *play(s, p) {
    const m = s.w / 2, h = s.hero('hana', m - 40, 'umbrella'); s.item('scroll', m - 74, s.ground - 10)
    while (true) { const kinds: Foe[] = ['ghost', 'oni', 'spy']; for (const [i, k] of kinds.entries()) { const f = s.foe(k, s.w + 20); yield* s.to(f, m + 30, 150); if (!i) { s.bubble(h, p.fr ? 'Je m\'en souviendrai' : 'I will remember', 900, TONE.brand); yield 700; yield* s.slash(h, f, { power: 1.6 }) } else { s.bubble(h, p.fr ? 'Je te connais' : 'I know you', 600, TONE.brand); yield* s.slash(h, f, { quick: true, power: 1.8, move: i === 1 ? 'thrust' : 'up' }) } yield* s.out(h, f, p.fr ? 'Reconnu' : 'Recognised'); yield* s.to(h, m - 40, 200); h.dir = 1 } yield 700 }
  } },
  'tour-cost': PACKS['cost-loop-breaker'],
  'tour-end': { place: 'sunset', poster: 1200, *play(s) {
    const m = s.w / 2, cast: [string, Weapon | null, number][] = [['musashi', 'katana', -72], ['kage', 'kunai', -38], ['yumi', null, 0], ['rin', 'spear', 40], ['yuki', 'kunai', 74]], all = cast.map(([id, w, x], i) => { const a = s.hero(id, m + x, w); s.run((function* () { yield i * 130; while (true) { a.pose = 'win'; a.vy = 150; yield 520; a.pose = null; yield 1300 } })()); return a })
    while (all.length) { s.confetti(m + s.rand(-60, 60), 40, 26); yield 1500 }
  } },
}
export const SCENES: Record<string, SceneDef> = { siege, duel, ...tour, ...PACKS }
