# Dojoburo

**Firewall for the agentic era.** Des packs de sécurité ouverts et modulaires qui testent, contiennent et adaptent vos agents IA.

Un agent demande la permission avant chaque action. Dojoburo répond : autorisé, bloqué ou agent en pause.

```
Agent ── POST /api/v1/check ──> Runtime Guard ── Threat Packs, plafonds, outils, mémoire ──> { allowed, reason, rule_id, action }
              Dojo (red team) ── mêmes packs, même moteur ──> score ── 1 clic ──> Runtime Guard
```

## Démarrer

Prérequis : Node 20.9 ou plus récent.

```bash
npm install
npm run generate      # packs validés, dessins produits
npm run dev           # http://localhost:3000
```

Sans aucune variable, le site public et la démo (`/demo`) fonctionnent. Les comptes, l'API et le tableau de bord demandent Supabase.

## Mettre en production

1. **Supabase** : créez un projet, ouvrez l'éditeur SQL et exécutez `supabase/migrations/001_init.sql`, puis `supabase/migrations/002_billing.sql`. Pour un espace d'exemple, exécutez ensuite `supabase/seed.sql` (3 agents, 10 packs, 30 traces, 4 alertes critiques).
2. **Connexion** (e-mail, Google, GitHub) : suivez [docs/AUTH.md](docs/AUTH.md).
3. **Second facteur** : *Authentication > Multi-factor*, activez TOTP.
4. **Variables** : copiez `.env.example` dans les réglages Vercel. `API_KEY_PEPPER`, `VISITOR_SALT` et `CRON_SECRET` se créent avec `openssl rand -hex 32`.
5. **Vercel** : déployez. Les deux tâches de `vercel.json` (flux des menaces toutes les 30 minutes, entretien toutes les heures) demandent le plan Pro.
6. **Premier flux** : `curl -H "Authorization: Bearer $CRON_SECRET" https://votre-domaine/api/cron/sync-threats` installe les dix packs sans attendre.
7. **Paiements** (facultatif) : suivez [docs/STRIPE.md](docs/STRIPE.md).

`GET /api/health` indique ce qui est branché. `api` : les clés fonctionnent. `cron` : les packs et le ménage tournent seuls. `packs` : nombre de packs installés.

L'app installée se met à jour seule : chaque déploiement change `/sw.js` (`src/pwa/worker.js`), et une icône modifiée change d'adresse (`src/lib/build.ts`). Elle ne se recharge jamais pendant une saisie, dans une fenêtre ouverte ou devant une clé (`data-hold`).

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm test` | Style, types, tests du moteur, du bouclier et des contenus |
| `npm run test:db` | Le schéma sur un vrai Postgres : isolation, droits, quotas |
| `npm run build` | Packs, dessins, compilation, scellage CSP |
| `npm run test:e2e` | Le parcours complet dans un navigateur (Postgres local, `scripts/supabase-lite.mjs` à la place de Supabase) |
| `npm run audit:ui` | Accessibilité, débordements, page hors ligne, sur trois tailles d'écran |
| `node scripts/sign-feed.mjs` | Signature facultative du flux |

## Organisation

| Dossier | Contenu |
| --- | --- |
| `threat-packs/` | Les packs en YAML et leur index. Voir [docs/PACKS.md](docs/PACKS.md) |
| `src/engine/` | Le moteur : fonctions pures, partagées par l'API, le Dojo et la démo |
| `src/app/api/` | `v1/check`, `v1/ingest`, tâches planifiées, santé |
| `src/app/actions/` | Toutes les écritures du tableau de bord |
| `src/app/[lang]/` | Pages publiques, connexion, démo, tableau de bord |
| `src/lib/` | Bouclier, secrets, réseau, flux, SEO |
| `supabase/` | Schéma, règles RLS, données d'exemple |
| `public/sdk/` | SDK JavaScript et Python, un fichier chacun |
| `art/` | Le générateur de pixel art |

## Ce qui se met à jour tout seul

- **Le flux** : les packs publiés dans `threat-packs/` arrivent en production sans déploiement, après contrôle de l'empreinte, du format et de leurs propres tests. Une nouveauté commence en observation.
- **La mémoire** : une attaque contenue laisse une empreinte. Après trois rencontres confirmées, elle bloque aussi les variantes.
- **La posture** : quand les attaques se multiplient sur un espace, les alertes deviennent des blocages, puis tout se détend.
- **Le bouclier du site** : scanners et aspirateurs accumulent un score. Les bannissements s'allongent et sont partagés entre les serveurs.

Le détail et les limites sont dans [SECURITY.md](SECURITY.md).

## Audit des ressources conservées

Le produit précédent dessinait tout son univers par le code. Ce générateur est conservé dans `art/`, sans changer un pixel des personnages ; `npm run generate` en tire 160 images (186 Ko).

### Les dix personnages qui ont un poste

| Personnage | Poste | Où on le rencontre |
| --- | --- | --- |
| Sora | Sensei, auditeur de sécurité | Accueil, conseils, création de l'espace |
| Rio | Sparring partner, red team | Dojo |
| Rin | Gardien du périmètre, Runtime Guard | Garde, connexion, page hors ligne |
| Hana | Gardienne de la mémoire immunitaire | Mémoire, invitation |
| Ume | Gardienne des comptes, FinOps | Plafonds et coûts |
| Emi | Chercheuse en menaces | Threat Packs |
| Nao | Maître des flux, observabilité | Activité |
| Tetsu | Gardien du coffre, données | Clés, erreurs |
| Jun | Scribe des règles, conformité | OWASP, règlement européen |
| Haru | Ouvre la porte, SDK | Documentation |

### Les vingt et un qui prêtent leur visage aux agents des clients

Yumi, Akira et Daichi jouent les trois agents de la démo (Concierge, Runner, Ledger). Taro, Mei, Kenji, Aiko, Ren, Kai, Riku, Sena, Nori, Momo, Fumi, Taku, Hoshi, Ken, Iro, Akane, Mika et Kaede sont proposés à la création d'un agent, avec les dix premiers.

### Les quatre combattants, et les dix monstres

Musashi et Tomoe (samouraïs), Kage et Yuki (ninjas) défendent le dojo sur l'accueil et peuvent aussi prêter leur visage à un agent. Chaque pack a son monstre et son lieu (`src/game/places.ts`) ; un nouveau pack doit recevoir les siens, un test le vérifie.

### Les scènes animées

| Fichier | Rôle |
| --- | --- |
| `art/fighters.ts`, `art/foes.ts`, `art/places.ts` | Poses, armes, monstres et lieux, dessinés à la compilation |
| `src/game/stage.ts` | Le moteur : acteurs, coups, étincelles, secousses |
| `src/game/scenes.ts` | Les chorégraphies : siège de l'accueil, un combat par pack, tutoriel, combat du dojo |
| `src/game/scene.tsx` | Le composant : chargé à la première scène visible, arrêté hors écran, image fixe si le visiteur demande moins d'animations |

Dans le dojo, les coups viennent du vrai rapport : un nombre vert est une attaque contenue, un nombre rouge une attaque passée.

### Les décors

| Ressource | Nouveau rôle |
| --- | --- |
| Temple en coupe | Le Dojo, sur l'accueil et l'image de partage |
| Six pagodes de couleur | La carte du périmètre |
| Cinq salles | Test, garde, mémoire, laboratoire, code |
| Collines, nuages, carte du monde | Parallaxe de l'accueil, connexion, pied de page |
| Logo | Inchangé |
| Outfit, violet `#7c3aed`, boutons en léger relief | Conservés, sur fond clair |

### Ce qui n'est pas repris

Cours, école, communauté, paiements, comptes Privy et application de bureau. Tout reste dans l'historique Git, au commit `6e181f1`.
