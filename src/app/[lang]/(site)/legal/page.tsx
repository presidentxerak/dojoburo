import type { Metadata } from 'next'
import Link from 'next/link'
import { Prose } from '@/components/site/prose'
import { PublisherCard } from '@/components/site/publisher'
import { PageHead } from '@/components/site/section'
import { href, tr, type Lang } from '@/lib/i18n'
import { MEDIATOR as M } from '@/lib/legal'
import { meta } from '@/lib/seo'

type Props = { params: Promise<{ lang: Lang }> }
/** Not indexed, not archived, absent from the sitemap. It stays out of robots.txt on purpose: a crawler must be able to read "noindex". */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params
  const t = tr(lang)
  return { ...meta(lang, '/legal', t('Legal notice', 'Mentions légales'), t('Publisher, hosting and mediation.', 'Éditeur, hébergement et médiation.'), false), robots: { index: false, follow: false, noarchive: true, nosnippet: true, noimageindex: true } }
}
export default async function Legal({ params }: Props) {
  const { lang } = await params
  const t = tr(lang)
  return (
    <>
      <PageHead title={t('Legal notice', 'Mentions légales')} lead={t('Who publishes Dojoburo, and who to turn to.', 'Qui édite Dojoburo, et à qui vous adresser.')} />
      <Prose sections={[
        { title: t('Publisher', 'Éditeur'), body: [t('Dojoburo is published by a sole trader registered in France (entrepreneur individuel), who is also, in that capacity, the publication director. The details are hidden from robots: one click shows them.', 'Dojoburo est édité par un entrepreneur individuel (EI) inscrit au Registre national des entreprises, qui en est, en cette qualité, le directeur de la publication. Ses coordonnées sont masquées aux robots : un clic les affiche.'), <PublisherCard key="p" lang={lang} />] },
        { title: t('Hosting', 'Hébergement'), body: [
          <span key="v" className="block"><b>Vercel Inc.</b><br />440 N Barranca Ave #4133, Covina, CA 91723, {t('United States', 'États-Unis')}<br />{t('Phone:', 'Téléphone :')} <a className="link" href="tel:+15592887060">+1 559 288 7060</a><br /><a className="link" href="https://vercel.com/" rel="noopener noreferrer" target="_blank">vercel.com</a></span>,
          t('Database and accounts: Supabase, Inc., region eu-west-3 (Paris).', 'Base de données et comptes : Supabase, Inc., région eu-west-3 (Paris).'),
          <span key="d" className="block">{t('Providers and data transfers are detailed in the', 'Le détail des prestataires et des transferts de données figure dans la')} <Link className="link" href={href(lang, '/privacy')}>{t('privacy policy', 'politique de confidentialité')}</Link>.</span>,
        ] },
        { title: t('Consumer mediation', 'Médiation de la consommation'), body: [
          t('If you are a consumer, write to us first. If we do not find a solution together, you can use the mediator, free of charge, within one year of your written complaint.', 'Si vous êtes un consommateur, écrivez-nous d\'abord. Si nous ne trouvons pas de solution ensemble, vous pouvez saisir gratuitement le médiateur, dans l\'année qui suit votre réclamation écrite.'),
          <span key="m" className="block not-italic"><b>{M.name}</b><br />{M.address}<br />{t('Phone', 'Téléphone')} : <a className="link" href={`tel:${M.phone.replace(/\s/g, '')}`}>{M.phone}</a><br />E-mail : <a className="link" href={`mailto:${M.email}`}>{M.email}</a><br /><a className="link" href={M.site} rel="noopener noreferrer" target="_blank">{t('Open a case', 'Déclarer un litige')}</a></span>,
        ] },
      ]} />
    </>
  )
}
