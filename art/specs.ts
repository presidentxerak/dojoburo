// LES 31 PERSONNAGES · leurs fiches viennent telles quelles de l'univers d'origine :
// même visage, même tenue. Leur nouveau rôle est écrit dans src/content/crew.ts.
import type { ChibiSpec } from './chibi'

const base: Omit<ChibiSpec, 'species' | 'variant'> = {
  skin: '#f6c9a3', hair: 'short', hairColor: '#2b1d16', eyes: 'dot', mouth: 'smile', outfit: 'kimono',
  outfitColor: '#7c3aed', accent: '#1e1b4b', pants: '#1e1b4b', accessory: 'none', facial: 'none', pride: 'none',
}
const human = (o: Partial<ChibiSpec>): ChibiSpec => ({ ...base, species: 'human', variant: 'human', ...o })

export const SPECS: Record<string, ChibiSpec> = {
  sora: human({ skin: '#ffe0c8', hair: 'none', hairColor: '#e9e4da', facial: 'beard', accessory: 'wizard', accent: '#6d28d9', outfit: 'kimono', outfitColor: '#4c1d95', eyes: 'happy' }),
  hana: human({ skin: '#e7ad82', hair: 'bun', hairColor: '#e9e4da', accessory: 'glasses', outfit: 'kimono', outfitColor: '#7c3aed', accent: '#f7c948' }),
  kenji: human({ skin: '#c98a5e', hair: 'spiky', hairColor: '#ff6b3d', accessory: 'sunglasses', outfit: 'hoodie', outfitColor: '#22c55e', accent: '#14532d' }),
  aiko: human({ skin: '#ffe0c8', hair: 'long', hairColor: '#ff5fa2', accessory: 'headphones', outfit: 'tee', outfitColor: '#ec4899', accent: '#1e1b4b' }),
  ren: human({ skin: '#9b6440', hair: 'curly', hairColor: '#2b1d16', accessory: 'cap', outfit: 'hoodie', outfitColor: '#1e293b', accent: '#7c3aed' }),
  mei: human({ skin: '#f6c9a3', hair: 'bob', hairColor: '#5a3a22', accessory: 'glasses', outfit: 'overalls', outfitColor: '#0ea5e9', accent: '#f5f5f4' }),
  taro: human({ skin: '#e7ad82', hair: 'short', hairColor: '#2b1d16', facial: 'mustache', outfit: 'suit', outfitColor: '#1e3a8a', accent: '#ef4444' }),
  yumi: human({ skin: '#ffe0c8', hair: 'ponytail', hairColor: '#b0703a', accessory: 'headphones', outfit: 'suit', outfitColor: '#14b8a6', accent: '#f5f5f4' }),
  kai: { ...base, species: 'animal', variant: 'cat', accessory: 'beret', accent: '#ef4444', outfit: 'tee', outfitColor: '#f59e0b', eyes: 'happy' },
  nori: human({ skin: '#c98a5e', hair: 'bob', hairColor: '#2b1d16', accessory: 'glasses', outfit: 'dress', outfitColor: '#a16207', accent: '#f5f5f4' }),
  riku: { ...base, species: 'animal', variant: 'bunny', accessory: 'cap', accent: '#3b82f6', outfit: 'hoodie', outfitColor: '#3b82f6', eyes: 'big' },
  emi: { ...base, species: 'alien', variant: 'bigeyes', skin: '#8ee07a', accessory: 'goggles', outfit: 'labcoat', outfitColor: '#6366f1', accent: '#6366f1' },
  haru: { ...base, species: 'robot', variant: 'screen', eyes: 'happy', accessory: 'headphones', accent: '#84cc16', outfit: 'hoodie', outfitColor: '#1e293b' },
  sena: human({ skin: '#6b4128', hair: 'curly', hairColor: '#a86bff', outfit: 'suit', outfitColor: '#a855f7', accent: '#f5f5f4', accessory: 'flower' }),
  jun: human({ skin: '#f6c9a3', hair: 'short', hairColor: '#e9e4da', accessory: 'glasses', outfit: 'suit', outfitColor: '#1c1917', accent: '#b45309', facial: 'beard' }),
  akira: human({ skin: '#e7ad82', hair: 'ponytail', hairColor: '#2b1d16', accessory: 'headphones', outfit: 'hoodie', outfitColor: '#f97316', accent: '#1e293b', eyes: 'happy' }),
  momo: { ...base, species: 'weird', variant: 'mushroom', accessory: 'flower', outfit: 'overalls', outfitColor: '#ec4899', accent: '#f97316', eyes: 'big' },
  fumi: human({ skin: '#f6c9a3', hair: 'bun', hairColor: '#7c2d12', accessory: 'glasses', outfit: 'dress', outfitColor: '#b45309', accent: '#78350f', eyes: 'happy' }),
  taku: human({ skin: '#e7ad82', hair: 'spiky', hairColor: '#111827', accessory: 'beret', outfit: 'tee', outfitColor: '#dc2626', accent: '#111827', eyes: 'dot' }),
  hoshi: { ...base, species: 'animal', variant: 'fox', outfit: 'hoodie', outfitColor: '#e11d48', accent: '#1e1b4b', accessory: 'headphones', eyes: 'big' },
  nao: human({ skin: '#ffe0c8', hair: 'bob', hairColor: '#0e7490', accessory: 'none', outfit: 'tee', outfitColor: '#0891b2', accent: '#164e63', eyes: 'happy' }),
  ken: human({ skin: '#c98d5e', hair: 'buzz', hairColor: '#111827', accessory: 'glasses', outfit: 'suit', outfitColor: '#4f46e5', accent: '#1e1b4b', facial: 'mustache' }),
  ume: human({ skin: '#f6c9a3', hair: 'long', hairColor: '#3f2a1d', accessory: 'glasses', outfit: 'suit', outfitColor: '#059669', accent: '#064e3b', eyes: 'dot' }),
  iro: { ...base, species: 'alien', variant: 'bigeyes', skin: '#a78bfa', outfit: 'kimono', outfitColor: '#9333ea', accent: '#facc15', accessory: 'beret' },
  akane: human({ skin: '#ffe0c8', hair: 'curly', hairColor: '#c2410c', accessory: 'bow', outfit: 'dress', outfitColor: '#ea580c', accent: '#7c2d12', eyes: 'wink' }),
  rin: { ...base, species: 'robot', variant: 'visor', skin: '#93c5fd', outfit: 'hoodie', outfitColor: '#2563eb', accent: '#1e3a8a', accessory: 'none' },
  tetsu: { ...base, species: 'robot', variant: 'screen', skin: '#86efac', outfit: 'labcoat', outfitColor: '#16a34a', accent: '#14532d', accessory: 'goggles' },
  daichi: human({ skin: '#c98d5e', hair: 'short', hairColor: '#1c1917', accessory: 'sunglasses', outfit: 'suit', outfitColor: '#ca8a04', accent: '#1c1917', eyes: 'happy' }),
  mika: human({ skin: '#ffe0c8', hair: 'long', hairColor: '#be185d', accessory: 'flower', outfit: 'dress', outfitColor: '#db2777', accent: '#500724', eyes: 'happy' }),
  kaede: human({ skin: '#c98a5e', hair: 'bob', hairColor: '#1f1235', accessory: 'glasses', outfit: 'suit', outfitColor: '#c026d3', accent: '#4a044e', eyes: 'happy' }),
  // Les quatre combattants. Demandé : « ajouter des agents samouraïs, ninja, pour donner un peu plus d'action ».
  musashi: human({ skin: '#e7ad82', hair: 'none', hairColor: '#2b1d16', facial: 'mustache', accessory: 'kabuto', accent: '#c81e3a', outfit: 'armor', outfitColor: '#c81e3a', pants: '#1e1b4b' }),
  tomoe: human({ skin: '#ffe0c8', hair: 'long', hairColor: '#1f1235', accessory: 'kabuto', accent: '#6d28d9', outfit: 'armor', outfitColor: '#6d28d9', pants: '#312e81', eyes: 'big' }),
  kage: human({ skin: '#e7ad82', hair: 'none', accessory: 'hood', accent: '#27304a', outfit: 'shinobi', outfitColor: '#27304a', pants: '#1b2238', eyes: 'dot' }),
  yuki: human({ skin: '#ffe0c8', hair: 'none', accessory: 'hood', accent: '#e8ecf8', outfit: 'shinobi', outfitColor: '#dfe5f5', pants: '#aab4cf', eyes: 'big' }),
  rio: { ...base, species: 'monster', variant: 'horns', skin: '#9b6bff', outfit: 'suit', outfitColor: '#d946ef', accent: '#1e1b4b', accessory: 'glasses' },
}
