# Paiements : Stripe

Stripe garde les cartes, les factures et l'état des abonnements. Dojoburo ne garde que la formule de chaque espace.

```
Tarifs ──> Réglages ──> Stripe Checkout ──> retour dans Réglages (formule à jour)
                              └──> /api/stripe/webhook (tous les changements suivants)
```

Commencez en **mode test**, puis refaites les étapes 2 à 5 en **mode réel** : produits, webhook et clés y sont distincts.

## 1. Base de données

Exécutez `supabase/migrations/002_billing.sql`, une seule fois, après `001_init.sql`.

## 2. Produits

<https://dashboard.stripe.com/test/products> · réel : <https://dashboard.stripe.com/products>

| Produit | Métadonnée `plan` | Prix mensuel | Lookup key | Prix annuel | Lookup key |
| --- | --- | --- | --- | --- | --- |
| Dojoburo Solopreneur | `solo` | 19 € | `solo_monthly` | 190 € | `solo_yearly` |
| Dojoburo Petite entreprise | `business` | 99 € | `business_monthly` | 990 € | `business_yearly` |
| Dojoburo Grande entreprise | `enterprise` | 499 € | `enterprise_monthly` | 4 990 € | `enterprise_yearly` |

Récurrent, tarif fixe, en euros, taxe **exclusive**. Un prix qui diffère de la page Tarifs est refusé au paiement : pour changer un prix, modifiez aussi `src/content/plans.ts`.

## 3. Portail client

<https://dashboard.stripe.com/test/settings/billing/portal> · réel : <https://dashboard.stripe.com/settings/billing/portal>

Activez : factures, moyens de paiement, annulation **à la fin de la période**, changement de formule avec les trois produits et leurs six prix. Enregistrez, même sans rien changer : sans cela le portail ne s'ouvre pas.

## 4. Webhook

<https://dashboard.stripe.com/test/webhooks> · réel : <https://dashboard.stripe.com/webhooks>

- Adresse : `https://www.dojoburo.com/api/stripe/webhook`
- Événements : `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`

## 5. Variables Vercel, puis redéploiement

| Variable | Valeur |
| --- | --- |
| `STRIPE_SECRET_KEY` | `sk_test_...` puis `sk_live_...` : <https://dashboard.stripe.com/apikeys> |
| `STRIPE_BILLING_WEBHOOK_SECRET` | `whsec_...`, affiché sur la page du webhook |
| `STRIPE_AUTOMATIC_TAX` | `true` seulement une fois Stripe Tax réglé : <https://dashboard.stripe.com/settings/tax> |

`/api/health` répond alors `"billing":"ok"`. Tant qu'il manque une des deux premières, les prix s'affichent et rien ne peut être acheté.

## Règles

- Seul le propriétaire de l'espace achète, change ou arrête.
- Un paiement en retard garde la formule tant que Stripe réessaie. Ensuite l'espace revient à la formule gratuite, sans perdre ses agents.
- Supprimer un espace arrête d'abord son abonnement. Si Stripe ne répond pas, rien n'est effacé.
- Le webhook ne croit pas le contenu d'un événement : il relit l'abonnement chez Stripe. L'ordre d'arrivée ne compte pas.
