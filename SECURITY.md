# Sécurité

## Signaler une faille

Utilisez le signalement privé de GitHub (onglet *Security*, *Report a vulnerability*) ou l'adresse indiquée sur la page `/security`. N'ouvrez pas de ticket public.

## Ce qui protège les clients

| Risque | Réponse | Où |
| --- | --- | --- |
| Lire les données d'un autre espace | RLS sur toutes les tables, vérifiée par des tests | `supabase/migrations`, `tests/db` |
| Vol de clé API | Seule une empreinte HMAC est conservée, clé affichée une fois, révocation immédiate | `src/lib/secrets.ts` |
| Vol de mot de passe | Lien par e-mail, second facteur exigé par la base et pas seulement par l'écran | `private.session_ok()` |
| Script injecté | CSP par nonce sur les pages privées, par empreinte sur les pages statiques | `src/proxy.ts`, `scripts/csp-hashes.mjs` |
| Webhook vers le réseau interne | HTTPS public seulement, adresse vérifiée à l'ouverture de la connexion, corps signé | `src/lib/net.ts` |
| Expression régulière piégée | Moteur RE2, en temps linéaire | `src/engine/regex.ts` |
| Secrets dans les traces | Masqués avant l'écriture | `src/engine` |
| Flux de menaces altéré | Empreinte, format, tests du pack, signature facultative | `src/lib/feed.ts` |
| Protection jamais testée | La base refuse d'activer un pack qui n'est pas passé par le Dojo | déclencheur `pack_not_tested` |

## Ce qui s'adapte aux attaques

1. **Bouclier du site** : sondes, outils d'aspiration et pages pièges donnent des points. Au seuil, le visiteur est banni, plus longtemps à chaque récidive. Les bannissements sont partagés par la base et la tolérance baisse pendant une vague. L'adresse IP n'est jamais conservée, seulement une empreinte salée.
2. **Mémoire immunitaire** : les attaques contenues laissent une empreinte de similarité, qui bloque les variantes après trois rencontres confirmées. Elle s'examine et s'efface dans le tableau de bord.
3. **Posture** : la garde se durcit seule sous une rafale, puis se détend.
4. **Flux** : de nouvelles règles sans déploiement.

## Limites connues

- Les règles reconnaissent des schémas connus. Aucun filtre n'arrête tout : les plafonds, la liste d'outils et le coupe-circuit existent pour cela.
- Le bouclier ralentit et décourage l'aspiration du site. Il n'empêche pas de copier une page publique, et ne remplace pas la protection DDoS de l'hébergeur.
- Le mode du SDK en cas de panne est un choix du client : arrêter (par défaut) ou continuer.
- Aucun audit externe n'a encore été réalisé.
