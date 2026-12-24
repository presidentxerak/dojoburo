import type { Metadata } from 'next'
import { PageHead } from '@/components/site/section'
import { Prose } from '@/components/site/prose'
import { CONTACT_EMAIL } from '@/lib/env'
import { tr, type Lang } from '@/lib/i18n'
import { LEGAL } from '@/lib/legal'
import { meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  return meta(lang, '/terms', tr(lang)('Terms of use', 'Conditions d\'utilisation'), tr(lang)('The rules for using Dojoburo during the beta.', 'Les règles d\'utilisation de Dojoburo pendant la bêta.'))
}
export default async function Terms({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <PageHead title={t('Terms of use', 'Conditions d\'utilisation')} lead={t('Short, because the service is simple. They apply to the beta.', 'Courtes, car le service est simple. Elles s\'appliquent à la bêta.')} />
      <Prose sections={[
        { title: t('The service', 'Le service'), body: [t('Dojoburo analyses the requests of your AI agents and answers with a decision. It is a beta: it may change, and it may be interrupted.', 'Dojoburo analyse les demandes de vos agents IA et répond par une décision. Il s\'agit d\'une bêta : le service peut évoluer et connaître des interruptions.'), t('It lowers a risk, it does not remove it. No filter stops every attack. You remain responsible for your agents, their rights and what they do.', 'Il réduit un risque, il ne le supprime pas. Aucun filtre n\'arrête toutes les attaques. Vous restez responsable de vos agents, de leurs droits et de ce qu\'ils font.')] },
        { title: t('Your side', 'De votre côté'), body: [t('Keep your keys on a server, revoke them if they leak, and do not use the service to attack someone else. The red team is meant for your own agents.', 'Gardez vos clés sur un serveur, révoquez-les en cas de fuite, et n\'utilisez pas le service pour attaquer autrui. La red team est faite pour vos propres agents.')] },
        { title: t('Price', 'Prix'), body: [t('Prices are in euros, before tax. A subscription is paid in advance, by month or by year, and renews by itself. You stop it whenever you want from the settings: it then runs until the end of the period already paid. Deleting the workspace stops it at once, without a refund of the time left.', 'Les prix sont en euros, hors taxes. Un abonnement se paie d\'avance, au mois ou à l\'année, et se renouvelle seul. Vous l\'arrêtez quand vous voulez depuis les réglages : il court alors jusqu\'à la fin de la période déjà payée. Supprimer l\'espace l\'arrête immédiatement, sans remboursement du temps restant.')] },
        { title: t('Your data', 'Vos données'), body: [t('It belongs to you. You can delete your workspace at any time from the settings: its content is erased at once.', 'Elles vous appartiennent. Vous pouvez supprimer votre espace à tout moment depuis les réglages : son contenu est effacé immédiatement.')] },
        { title: t('Publisher', 'Éditeur'), body: [[LEGAL.publisher, LEGAL.address, LEGAL.registration, CONTACT_EMAIL].filter(Boolean).join(' · ') || t('The identity of the publisher will be completed before the end of the beta.', 'L\'identité de l\'éditeur sera complétée avant la fin de la bêta.'), t('Hosting: Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, United States.', 'Hébergement : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis.')] },
      ]} />
    </>
  )
}
