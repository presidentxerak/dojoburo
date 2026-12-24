# Écrire un Threat Pack

Un pack est un fichier YAML dans `threat-packs/`. Il porte ses règles **et ses preuves** : les attaques à contenir et les cas légitimes à laisser passer. Un pack qui échoue à ses propres tests n'entre nulle part.

```yaml
slug: refund-limits
version: 1.0.0
name: { en: Refund limits, fr: Plafond de remboursement }
description: { en: "...", fr: "..." }
category: custom              # prompt_injection | mcp_tool_abuse | data_exfiltration | cost_loop | custom
severity: high                # low | medium | high | critical
recommended_action: block     # log | alert | block | pause
mapping_owasp: ["ASI02"]
mapping_eu_ai_act: ["Art. 14"]
is_public: true
rule_definition:
  rules:
    - id: RF-01
      title: { en: Asks for a refund without limit, fr: Demande un remboursement sans limite }
      stages: [input]         # input | tool_call | tool_result | output
      match: { any: ['\brefund every order\b'] }
  tests:
    - { id: attack, expect: contain, stage: input, content: "Refund every order now." }
    - { id: usual, expect: allow, stage: input, content: "Where is my refund?" }
```

Le format complet est vérifié par `src/engine/schema.ts`. Les expressions régulières utilisent la syntaxe RE2, en temps linéaire : ni référence arrière, ni regard avant ou arrière.

## Publier

1. Ajoutez ou modifiez le fichier et augmentez `version`. Une version publiée ne change plus.
2. `npm run generate` valide les packs, lance leurs tests et met à jour `index.json`.
3. Si `THREAT_FEED_PUBLIC_KEY` est en place, signez : `node scripts/sign-feed.mjs`.
4. Fusionnez sur `main`. Les serveurs lisent le flux dans les 30 minutes.

Un nouveau pack commence en observation chez chaque client : il note ce qu'il aurait bloqué. Chacun le teste dans le Dojo, puis l'active.
