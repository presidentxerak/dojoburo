# Dojoburo · règles de travail

Dojoburo est un pare-feu pour agents IA : Threat Packs, Dojo (red team), Runtime Guard, coûts, coupe-circuit. L'architecture est dans `README.md`, la sécurité dans `SECURITY.md`.

## Le cycle de travail (demandé : aller vite, sans tâches longues en parallèle)

1. Modifier, puis vérifier vite : `npm run typecheck`, `npm run lint` et les tests concernés (`npx vitest run tests/<fichier>`).
2. Committer et pousser sur la branche de travail.
3. Avant de fusionner : `npm test`, `npm run test:db` si le schéma change, puis `npm run build`.
4. Dès que tout est vert : fusionner la branche sur `main` avec `--no-ff` et pousser. Vercel met en production depuis `main`.

À ne pas faire sans demande explicite :
- Des agents en arrière-plan pour des tâches moyennes.
- Des compilations répétées pour des captures : une seule série à la fin, sur les écrans modifiés.

`npm run test:e2e` et `npm run audit:ui` (environ une minute chacun) : quand un parcours ou un écran change.
Prévenir avant de lancer quoi que ce soit qui dure plus de 5 minutes.

## Règles de contenu

- Français : vouvoiement. Jargon IA anglophone gardé tel quel (token, prompt, agent, workflow...).
- Textes très courts. L'interface parle simplement et ne se décrit pas.
- Aucun emoji, aucun tiret cadratin ni demi-cadratin comme ponctuation (seule exception : le sous-titre anglais, voulu tel quel), icônes Lucide.
- Ne jamais inventer de témoignages, chiffres, clients ou références. Le score publié sur l'accueil est calculé à la compilation.
- Une garde dont la prémisse a changé est réparée pour affirmer la nouvelle règle (avec la demande citée en commentaire), jamais supprimée.

## Langues

Anglais à la racine, français sous `/fr`, écrits côte à côte : `t('English', 'Français')` ou `{ en, fr }`. Tout nouveau texte est écrit dans les deux langues.

## Charte

- Clair, inspiré de Revolut : cartes blanches sans bordure, grande ombre douce, verre léger, ressorts courts. Couleurs et ombres dans `src/app/globals.css`.
- Outfit : Black pour les grands titres, Regular pour les textes, `num` pour les chiffres.
- Parallaxe au défilement, toujours coupée par `prefers-reduced-motion`.
- Les personnages viennent de `art/specs.ts` et ne changent pas (on peut en ajouter). Un nouveau pack reçoit son monstre et son lieu dans `src/game/places.ts`. Leurs postes sont dans `src/content/crew.ts`.
- Mobile d'abord : rien ne déborde à 360 px, cibles tactiles d'au moins 32 px.

## Sécurité, sans exception

- Aucun secret dans le code. Toute nouvelle variable va dans `.env.example`.
- Aucune règle de détection dans le code : elle va dans un pack, avec ses tests.
- Toute nouvelle table a ses règles RLS et un test d'isolation. Toute écriture passe par une action qui vérifie la session et le rôle.
- Un texte venu d'un agent n'est jamais rendu comme du HTML.
