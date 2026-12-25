'use client'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '@/components/app/ui'
import { acceptOffer, deviceOf, type Device } from '@/lib/install'
import { pick, tr, type Bi, type Lang } from '@/lib/i18n'

const STEPS: Record<Device, Bi[]> = {
  ios: [{ en: 'Tap the Share button of the browser (a square with an arrow).', fr: 'Touchez le bouton Partager du navigateur (un carré avec une flèche).' }, { en: 'Choose "Add to Home Screen".', fr: 'Choisissez « Sur l\'écran d\'accueil ».' }, { en: 'Tap "Add".', fr: 'Touchez « Ajouter ».' }],
  android: [{ en: 'Open the menu of the browser (three dots).', fr: 'Ouvrez le menu du navigateur (trois points).' }, { en: 'Choose "Install app" or "Add to Home screen".', fr: 'Choisissez « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».' }],
  'mac-safari': [{ en: 'Open the File menu, at the top of the screen.', fr: 'Ouvrez le menu Fichier, en haut de l\'écran.' }, { en: 'Choose "Add to Dock".', fr: 'Choisissez « Ajouter au Dock ».' }],
  firefox: [{ en: 'Open dojoburo.com in Chrome, Edge or Safari.', fr: 'Ouvrez dojoburo.com dans Chrome, Edge ou Safari.' }, { en: 'Press this same button.', fr: 'Appuyez sur ce même bouton.' }],
  desktop: [{ en: 'Look for the install icon at the right of the address bar.', fr: 'Cherchez l\'icône d\'installation à droite de la barre d\'adresse.' }, { en: 'Or open the menu of the browser and look for "Install Dojoburo".', fr: 'Ou ouvrez le menu du navigateur et cherchez « Installer Dojoburo ».' }, { en: 'Already installed? Open it from your applications.', fr: 'Déjà installée ? Ouvrez-la depuis vos applications.' }],
}

/** Always with its words: an icon alone was not noticed. In the narrow header (soft), the words come from 1280 px.
    Gone once inside the installed app. */
export function InstallButton({ lang, tone = 'primary', className = '' }: { lang: Lang; tone?: 'primary' | 'soft'; className?: string }) {
  const t = tr(lang)
  const [steps, setSteps] = useState<Bi[] | null>(null)
  const label = t('Install the app', 'Installer l\'app')
  return (
    <div className={`[@media(display-mode:standalone)]:hidden ${className}`}>
      <button type="button" className={`btn w-full ${tone === 'soft' ? 'btn-sm bg-brand-soft !text-brand-deep max-xl:!px-2.5' : 'btn-primary'}`} aria-label={label} title={tone === 'soft' ? label : undefined}
        onClick={async () => { if (!(await acceptOffer())) setSteps(STEPS[deviceOf(navigator.userAgent, navigator.maxTouchPoints)]) }}><Download size={18} /><span className={tone === 'soft' ? 'max-xl:hidden' : ''}>{label}</span></button>
      <Modal open={!!steps} onClose={() => setSteps(null)} lang={lang} title={t('Install Dojoburo', 'Installer Dojoburo')}>
        <ol className="space-y-3 text-lg text-soft">{(steps ?? []).map((s, i) => <li key={s.en} className="flex gap-3"><b className="num grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-base text-brand-deep">{i + 1}</b><span className="pt-0.5">{pick(lang, s)}</span></li>)}</ol>
      </Modal>
    </div>
  )
}
