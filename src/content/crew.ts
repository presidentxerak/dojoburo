/**
 * The characters come unchanged from the previous product (art/specs.ts). Ten of
 * them now hold a post in the dojo of agents; the others lend their face to the
 * agents a customer creates.
 */
import type { Bi } from '@/lib/i18n'

export interface Crew { id: string; name: string; role: Bi; line: Bi }

export const CREW: Crew[] = [
  { id: 'sora', name: 'Sora', role: { en: 'Sensei, security auditor', fr: 'Sensei, auditeur de sécurité' }, line: { en: 'Reads the score of every agent, and tells you what to fix first.', fr: 'Lit le score de chaque agent et vous dit quoi corriger en premier.' } },
  { id: 'rio', name: 'Rio', role: { en: 'Sparring partner, red team', fr: 'Sparring partner, red team' }, line: { en: 'Attacks your agents in the dojo, so that nobody surprises them outside.', fr: 'Attaque vos agents dans le dojo, pour que personne ne les surprenne dehors.' } },
  { id: 'rin', name: 'Rin', role: { en: 'Perimeter guardian, Runtime Guard', fr: 'Gardien du périmètre, Runtime Guard' }, line: { en: 'Stands at the gate. No action goes through without an answer.', fr: 'Se tient à la porte. Aucune action ne passe sans réponse.' } },
  { id: 'hana', name: 'Hana', role: { en: 'Keeper of the immune memory', fr: 'Gardienne de la mémoire immunitaire' }, line: { en: 'Remembers each attack and recognises its cousins.', fr: 'Se souvient de chaque attaque et reconnaît ses cousines.' } },
  { id: 'ume', name: 'Ume', role: { en: 'Keeper of the purse, FinOps', fr: 'Gardienne des comptes, FinOps' }, line: { en: 'Cuts the loop before it empties the budget.', fr: 'Coupe la boucle avant qu\'elle ne vide le budget.' } },
  { id: 'emi', name: 'Emi', role: { en: 'Threat researcher, Threat Packs', fr: 'Chercheuse en menaces, Threat Packs' }, line: { en: 'Turns each new trick into a pack anyone can read.', fr: 'Transforme chaque nouvelle ruse en pack que tout le monde peut lire.' } },
  { id: 'nao', name: 'Nao', role: { en: 'Master of flows, observability', fr: 'Maître des flux, observabilité' }, line: { en: 'Follows every step of a run, from the first word to the last call.', fr: 'Suit chaque étape d\'une exécution, du premier mot au dernier appel.' } },
  { id: 'tetsu', name: 'Tetsu', role: { en: 'Keeper of the vault, data', fr: 'Gardien du coffre, données' }, line: { en: 'Keys, cards and secrets stay inside.', fr: 'Les clés, les cartes et les secrets restent à l\'intérieur.' } },
  { id: 'jun', name: 'Jun', role: { en: 'Scribe of the rules, compliance', fr: 'Scribe des règles, conformité' }, line: { en: 'Links each rule to OWASP and to the EU AI Act.', fr: 'Relie chaque règle à l\'OWASP et au règlement européen sur l\'IA.' } },
  { id: 'haru', name: 'Haru', role: { en: 'Opens the gate, SDK', fr: 'Ouvre la porte, SDK' }, line: { en: 'Connects your agent in a few lines of code.', fr: 'Connecte votre agent en quelques lignes de code.' } },
]
export const crew = (id: string) => CREW.find((c) => c.id === id)!

/** Faces offered to the customer's agents. */
export const FACES = ['yumi', 'akira', 'daichi', 'taro', 'mei', 'kenji', 'aiko', 'ren', 'kai', 'riku', 'sena', 'nori', 'momo', 'fumi', 'taku', 'hoshi', 'ken', 'iro', 'akane', 'mika', 'kaede', 'haru', 'rin', 'tetsu', 'emi', 'rio', 'sora', 'hana', 'ume', 'nao', 'jun',
  // Demandé : « ajouter des agents samouraïs, ninja ».
  'musashi', 'tomoe', 'kage', 'yuki'] as const
export const ROBOTS = new Set(['haru', 'rin', 'tetsu'])
