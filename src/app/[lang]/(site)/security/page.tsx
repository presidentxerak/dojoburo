import type { Metadata } from 'next'
import { JsonLd } from '@/components/ui/json-ld'
import { PageHead } from '@/components/site/section'
import { Prose } from '@/components/site/prose'
import { CONTACT_EMAIL } from '@/lib/env'
import { tr, type Lang } from '@/lib/i18n'
import { breadcrumbs, meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return meta(lang, '/security', t('How Dojoburo protects itself', 'Comment Dojoburo se protège'), t('Accounts, isolation, keys, adaptive shield and responsible disclosure.', 'Comptes, isolation, clés, bouclier adaptatif et signalement responsable.'))
}
export default async function Security({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <JsonLd data={breadcrumbs(lang, [[t('Security', 'Sécurité'), '/security']])} />
      <PageHead title={t('Who guards the guard?', 'Qui garde le garde ?')} lead={t('What we do today, in plain words, and what we do not claim.', 'Ce que nous faisons aujourd\'hui, en mots simples, et ce que nous ne prétendons pas.')} />
      <Prose sections={[
        { title: t('Your account', 'Votre compte'), body: [t('You sign in with Google, GitHub, a link sent by email, or a password of at least twelve characters. A second factor (authenticator app) can be turned on in the settings. Once it is on, the database itself refuses a session that has not passed it.', 'Vous vous connectez avec Google, GitHub, un lien reçu par e-mail ou un mot de passe d\'au moins douze caractères. Un second facteur (application d\'authentification) s\'active dans les réglages. Une fois activé, la base de données elle-même refuse une session qui ne l\'a pas passé.'), t('Sign-in pages give the same answer whether an address is known or not.', 'Les pages de connexion donnent la même réponse, que l\'adresse soit connue ou non.')] },
        { title: t('Isolation between workspaces', 'Isolation entre les espaces'), body: [t('Every table is closed by row level security. A member only reaches the rows of their workspace, with the rights of their role: owner, admin, member or viewer. These rules are tested on a real Postgres before each release.', 'Chaque table est fermée par la sécurité au niveau des lignes. Un membre n\'atteint que les lignes de son espace, avec les droits de son rôle : propriétaire, administrateur, membre ou lecteur. Ces règles sont testées sur un vrai Postgres avant chaque version.')] },
        { title: t('Keys and secrets', 'Clés et secrets'), body: [t('API keys are shown once. We keep a keyed digest, which cannot be turned back into a key. Webhooks are signed, and only sent to public HTTPS addresses, checked at the moment of the connection.', 'Les clés API s\'affichent une seule fois. Nous gardons une empreinte à clé, à partir de laquelle la clé ne peut pas être retrouvée. Les webhooks sont signés et envoyés uniquement vers des adresses HTTPS publiques, vérifiées au moment de la connexion.')] },
        { title: t('The adaptive shield', 'Le bouclier adaptatif'), body: [t('Scanners, injection probes, bulk copying tools and decoy links raise the score of a visitor. Above a threshold the visitor is banned, for ten minutes at first and up to seven days for repeat offenders. During a wave of attacks the threshold and the pace drop by themselves. The list is shared between all our servers in about twenty seconds.', 'Les scanners, sondes d\'injection, outils de copie en masse et liens leurres font monter le score d\'un visiteur. Au-delà d\'un seuil, il est banni, dix minutes d\'abord et jusqu\'à sept jours en cas de récidive. Pendant une vague d\'attaques, le seuil et la cadence baissent d\'eux-mêmes. La liste est partagée entre tous nos serveurs en vingt secondes environ.'), t('We store a digest of the network address, never the address. Search engines and answer engines are welcome on the public pages.', 'Nous conservons une empreinte de l\'adresse réseau, jamais l\'adresse. Les moteurs de recherche et de réponse sont les bienvenus sur les pages publiques.')] },
        { title: t('The threat feed', 'Le flux de menaces'), body: [t('A pack enters only if its digest matches the index, its format is valid and it passes its own tests. Its patterns run in linear time, so no pack can freeze the guard. A brand new pack arrives in observation and never blocks before you have tested it.', 'Un pack n\'entre que si son empreinte correspond à l\'index, si son format est valide et s\'il réussit ses propres tests. Ses motifs s\'exécutent en temps linéaire : aucun pack ne peut figer le garde. Un pack tout nouveau arrive en observation et ne bloque jamais avant que vous ne l\'ayez testé.')] },
        { title: t('What we do not claim', 'Ce que nous ne prétendons pas'), body: [t('We hold no certification today, and no external audit has been carried out yet. We will write it here when that changes.', 'Nous n\'avons aucune certification à ce jour, et aucun audit externe n\'a encore été réalisé. Nous l\'écrirons ici quand cela changera.')] },
        { title: t('Report a vulnerability', 'Signaler une vulnérabilité'), body: [CONTACT_EMAIL ? t(`Write to ${CONTACT_EMAIL} with the steps to reproduce. Please leave us time to fix it before you publish, and do not access data that is not yours.`, `Écrivez à ${CONTACT_EMAIL} avec les étapes pour reproduire. Merci de nous laisser le temps de corriger avant de publier, et de ne pas accéder à des données qui ne sont pas les vôtres.`) : t('Open a private security advisory on our GitHub repository, with the steps to reproduce. Please leave us time to fix it before you publish.', 'Ouvrez un avis de sécurité privé sur notre dépôt GitHub, avec les étapes pour reproduire. Merci de nous laisser le temps de corriger avant de publier.')] },
      ]} />
    </>
  )
}
