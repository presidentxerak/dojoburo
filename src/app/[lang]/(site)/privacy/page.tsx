import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHead } from '@/components/site/section'
import { Prose } from '@/components/site/prose'
import { CONTACT_EMAIL } from '@/lib/env'
import { href, tr, type Lang } from '@/lib/i18n'
import { meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  return meta(lang, '/privacy', tr(lang)('Privacy', 'Confidentialité'), tr(lang)('What Dojoburo stores, why, for how long, and your rights.', 'Ce que Dojoburo conserve, pourquoi, combien de temps, et vos droits.'))
}
export default async function Privacy({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <PageHead title={t('Privacy', 'Confidentialité')} lead={t('We keep what the guard needs, and nothing else. No advertising, no third-party tracker.', 'Nous gardons ce dont le garde a besoin, et rien d\'autre. Aucune publicité, aucun traceur tiers.')} />
      <Prose sections={[
        { title: t('What we store', 'Ce que nous conservons'), body: [t('Your account: email address, workspace, role, and a log of the changes made in the workspace. If you sign in with Google or GitHub, also the name, picture and identifier that they send us. We never see your password there, nor your messages, files or repositories.', 'Votre compte : adresse e-mail, espace, rôle, et un journal des modifications faites dans l\'espace. Si vous vous connectez avec Google ou GitHub, aussi le nom, la photo et l\'identifiant qu\'ils nous transmettent. Nous n\'y voyons jamais votre mot de passe, ni vos messages, vos fichiers ou vos dépôts.'), t('The activity of your agents: type of step, tool, usage, decision, and an excerpt of at most 300 characters in which keys, card numbers, bank accounts and the names in email addresses are masked. The full text is analysed in memory and not written.', 'L\'activité de vos agents : type d\'étape, outil, consommation, décision, et un extrait de 300 caractères au plus où les clés, numéros de carte, comptes bancaires et noms des adresses e-mail sont masqués. Le texte complet est analysé en mémoire et n\'est pas écrit.'), t('Protection of the site: a digest of your network address, kept for thirty days at most.', 'La protection du site : une empreinte de votre adresse réseau, gardée trente jours au plus.')] },
        { title: t('How long', 'Combien de temps'), body: [t('Traces: 7, 30, 90 or 365 days depending on the plan. Audit log: 400 days. Everything else: until you delete the workspace, which erases all of its data at once.', 'Les traces : 7, 30, 90 ou 365 jours selon la formule. Le journal d\'audit : 400 jours. Le reste : jusqu\'à la suppression de l\'espace, qui efface d\'un coup toutes ses données.')] },
        { title: t('Who processes it', 'Qui les traite'), body: [t('Our hosting providers: Vercel for the application, Supabase for the accounts and the database, Stripe for the payments. We never see your card. We do not sell data and we do not use the content of your agents to train a model.', 'Nos hébergeurs : Vercel pour l\'application, Supabase pour les comptes et la base de données, Stripe pour les paiements. Nous ne voyons jamais votre carte. Nous ne vendons pas de données et n\'utilisons pas le contenu de vos agents pour entraîner un modèle.')] },
        { title: t('Transfers outside the European Union', 'Transferts hors de l\'Union européenne'), body: [t('The database and the accounts are hosted in Paris (Supabase, region eu-west-3). Vercel, Supabase and Stripe are American companies: some data may be processed in the United States. Their data processing agreements include the standard contractual clauses of the European Commission.', 'La base de données et les comptes sont hébergés à Paris (Supabase, région eu-west-3). Vercel, Supabase et Stripe sont des sociétés américaines : certaines données peuvent être traitées aux États-Unis. Leurs accords de traitement des données contiennent les clauses contractuelles types de la Commission européenne.')] },
        { title: 'Cookies', body: [t('Only necessary ones: your session, your workspace and your language. This is why there is no consent banner.', 'Uniquement les cookies nécessaires : votre session, votre espace et votre langue. C\'est pourquoi il n\'y a pas de bandeau de consentement.')] },
        { title: t('Your rights', 'Vos droits'), body: [t('You can ask to see, correct, export or erase your data, and object to its processing. You may also contact your data protection authority, the CNIL in France.', 'Vous pouvez demander à consulter, corriger, exporter ou effacer vos données, et vous opposer à leur traitement. Vous pouvez aussi saisir votre autorité de protection des données, la CNIL en France.'), CONTACT_EMAIL ? `Contact : ${CONTACT_EMAIL}` : '', <Link key="l" href={href(lang, '/legal')} className="link">{t('Who is responsible for your data: see the legal notice', 'Responsable du traitement : voir les mentions légales')}</Link>].filter(Boolean) },
      ]} />
    </>
  )
}
