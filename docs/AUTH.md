# Connexion : e-mail, Google et GitHub

Tout passe par Supabase Auth. Google et GitHub renvoient vers Supabase, qui renvoie vers Dojoburo.

```
Dojoburo ──> Google ou GitHub ──> https://REF.supabase.co/auth/v1/callback ──> https://www.dojoburo.com/auth/callback
```

`REF` est l'identifiant du projet Supabase. Les secrets de Google et de GitHub se collent dans Supabase, jamais dans le code ni dans Vercel.

## 1. Supabase

1. Créez un projet : <https://supabase.com/dashboard/new>.
2. Exécutez `supabase/migrations/001_init.sql`, puis `supabase/migrations/002_billing.sql` : <https://supabase.com/dashboard/project/_/sql/new>.
3. Adresses de retour : <https://supabase.com/dashboard/project/_/auth/url-configuration>
   - *Site URL* : `https://www.dojoburo.com`
   - *Redirect URLs* : `https://www.dojoburo.com/auth/callback**`, et `http://localhost:3000/auth/callback**` pour le développement
   - Préversions Vercel, si besoin : `https://*-EQUIPE.vercel.app/auth/callback**`

## 2. E-mail

1. Fournisseur *Email* activé, *Confirm email* activé : <https://supabase.com/dashboard/project/_/auth/providers>.
2. Service d'envoi (SMTP) : <https://supabase.com/dashboard/project/_/auth/smtp>. Sans lui, Supabase n'envoie que quelques messages par heure. Désactivez le suivi des clics chez votre service : il abîme les liens.

## 3. Google

1. Projet : <https://console.cloud.google.com/projectcreate>.
2. Nom, logo et liens `/privacy` et `/terms` : <https://console.cloud.google.com/auth/branding>.
3. Public *External*, puis *Publish app* : <https://console.cloud.google.com/auth/audience>. En mode test, seules les adresses inscrites peuvent se connecter.
4. Client *Web application* : <https://console.cloud.google.com/auth/clients>
   - *Authorized JavaScript origins* : `https://www.dojoburo.com`
   - *Authorized redirect URIs* : `https://REF.supabase.co/auth/v1/callback`
5. Collez *Client ID* et *Client secret* dans Supabase, fournisseur *Google*.

Droits demandés : `openid`, `email`, `profile`. Rien d'autre.

## 4. GitHub

1. Dans Supabase, ouvrez *GitHub* et copiez *Callback URL* : <https://supabase.com/dashboard/project/_/auth/providers>.
2. Créez une *OAuth App* (pas une *GitHub App*) : <https://github.com/settings/applications/new>
   - *Application name* : `Dojoburo`
   - *Homepage URL* : `https://www.dojoburo.com`
   - *Authorization callback URL* : l'adresse copiée, `https://REF.supabase.co/auth/v1/callback`
   - *Enable Device Flow* : décoché
3. *Register application*, puis *Generate a new client secret*. GitHub ne le montre qu'une fois.
4. Collez *Client ID* et *Client secret* dans Supabase, activez *GitHub*, enregistrez.

Une *OAuth App* n'accepte qu'une adresse de retour. Un second projet Supabase demande une seconde *OAuth App*.

## 5. Vercel

Ajoutez les variables de `.env.example`, dont `NEXT_PUBLIC_AUTH_PROVIDERS=google,github`, puis redéployez : les variables `NEXT_PUBLIC_*` sont lues à la compilation. Un bouton absent de cette liste n'est pas affiché.

Le domaine principal est `www.dojoburo.com`. Redirigez `dojoburo.com` vers lui dans Vercel, *Settings > Domains* : la preuve de connexion est un cookie du domaine de départ.

## 6. Second facteur

Activez *TOTP* : <https://supabase.com/dashboard/project/_/auth/mfa>. Il s'applique aussi aux connexions Google et GitHub.

## En cas de problème

| Message | Cause |
| --- | --- |
| `redirect_uri_mismatch` (Google), `redirect_uri is not associated` (GitHub) | L'adresse `https://REF.supabase.co/auth/v1/callback` n'est pas recopiée à l'identique |
| `provider is not enabled` | Le fournisseur n'est pas activé dans Supabase |
| Retour sur l'accueil au lieu du tableau de bord | L'adresse de retour manque dans *Redirect URLs* |
| Accès bloqué par Google | L'application est encore en mode test |
| « Ce lien a expiré » | Lien déjà utilisé, ou ouvert dans un autre navigateur que celui de la demande |
