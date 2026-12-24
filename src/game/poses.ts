/**
 * The poses of a fighter, shared by the generator (art/fighters.ts) and by the
 * stage. Coordinates are pixels of a 56 × 48 cell, facing right, feet on 43.
 * The weapon is drawn apart, on the front hand, at one of sixteen angles.
 */
export const CELL = { w: 56, h: 48, cx: 28, ground: 43 }
export interface Pose { at: [number, number]; feet: [number, number][]; back: [number, number]; front: [number, number]; angle: number; shut?: boolean; flat?: boolean }
const P = (at: [number, number], feet: [number, number][], back: [number, number], front: [number, number], angle: number, x: Partial<Pose> = {}): Pose => ({ at, feet, back, front, angle, ...x })
export const POSES = {
  idle: P([0, 0], [[23, 42], [32, 42]], [20, 36], [37, 35], -45),
  breathe: P([0, 1], [[23, 42], [32, 42]], [20, 37], [37, 36], -40),
  run1: P([2, -1], [[18, 41], [37, 40]], [21, 34], [39, 36], -20),
  run2: P([2, 0], [[26, 42], [29, 40]], [23, 37], [37, 37], -10),
  run3: P([2, -1], [[36, 41], [20, 39]], [24, 38], [36, 34], -20),
  jump: P([1, -3], [[21, 39], [33, 37]], [18, 28], [39, 26], -70),
  windup: P([-3, 0], [[20, 42], [33, 42]], [16, 34], [26, 24], -160),
  swing: P([2, 0], [[19, 42], [36, 42]], [19, 36], [42, 29], -45),
  strike: P([4, 1], [[17, 42], [39, 42]], [20, 36], [45, 35], 20),
  thrust: P([4, 0], [[16, 42], [39, 42]], [19, 33], [47, 32], 0),
  guard: P([-1, 0], [[21, 42], [34, 42]], [34, 34], [38, 29], -90),
  hurt: P([-4, -1], [[24, 42], [34, 41]], [14, 29], [36, 27], -110, { shut: true }),
  ko: P([0, 0], [[23, 42], [32, 42]], [18, 34], [38, 34], 0, { shut: true, flat: true }),
  win: P([0, -1], [[22, 42], [33, 42]], [18, 36], [37, 21], -90),
} satisfies Record<string, Pose>
export type PoseName = keyof typeof POSES
export const POSE_NAMES = Object.keys(POSES) as PoseName[]

export const WEAPONS = ['katana', 'kunai', 'spear', 'hammer', 'staff', 'bow', 'umbrella', 'fan'] as const
export type Weapon = (typeof WEAPONS)[number]
export const WEAPON_CELL = 72

/** One monster per pack: what it looks like is what it does. */
export const FOES = ['oni', 'mimic', 'ghost', 'spy', 'cobra', 'bomb', 'thief', 'crow', 'worm', 'glutton'] as const
export type Foe = (typeof FOES)[number]
export const FOE_CELL = { w: 48, h: 44, ground: 41 }
export const FOE_FRAMES = ['move1', 'move2', 'attack', 'hurt'] as const

export const PLACES = ['hall', 'bamboo', 'night', 'gate', 'vault', 'snow', 'sunset', 'server', 'garden', 'market'] as const
export type Place = (typeof PLACES)[number]
export const PLACE = { w: 320, h: 112, ground: 94 }
