---
name: landing-page-prelaunch
domain: dev
level: avance
project: carPool / WaiPark
description: Construire et déployer la landing page pre-launch de carPool en Next.js statique — collecte de la waitlist, confirmation WhatsApp, analytics Plausible. Doit être live avant le Sprint 1 (avant le 1er juin 2026). Design system carPool complet (palette Earth, Bricolage Grotesque, PatternBars, composants CP).
---

# Landing Page Pre-launch — carPool

## Contexte

La landing page est le seul deliverable du Sprint 00. Elle précède l'app de plusieurs semaines et a un double rôle :
- **Court terme** : collecter une waitlist qualifiée (hosts + locataires) avant le lancement
- **Long terme** : vitrine SEO et point d'entrée pour les touristes (Phase 3)

Stack : **Next.js 14 App Router (SSG)** + Tailwind CSS + variables CSS carPool. Aucune dépendance à l'API NestJS — déployée indépendamment sur Vercel.

---

## Structure du projet

```
carpool-landing/
├── app/
│   ├── layout.tsx          # Fonts, meta globals, CSS vars injection
│   ├── page.tsx            # Page principale (SSG)
│   ├── api/
│   │   └── waitlist/
│   │       └── route.ts    # POST endpoint stockage waitlist
│   └── [lang]/             # i18n FR/EN (optionnel Phase 3)
├── components/
│   ├── brand/
│   │   ├── CarPoolWordmark.tsx
│   │   ├── CarIllustration.tsx
│   │   └── PatternBar.tsx
│   ├── sections/
│   │   ├── Navbar.tsx
│   │   ├── Hero.tsx
│   │   ├── SectionHosts.tsx
│   │   ├── SectionGuests.tsx
│   │   ├── TrustSignals.tsx
│   │   ├── WaitlistForm.tsx
│   │   └── Footer.tsx
│   └── ui/
│       ├── CpButton.tsx
│       ├── CpChip.tsx
│       └── WaitlistCounter.tsx
├── lib/
│   ├── supabase.ts
│   └── whatsapp.ts
├── public/
│   └── og-image.png        # 1200×630px pour les previews WhatsApp/OG
├── styles/
│   └── globals.css         # Variables --cp-* + reset
└── tailwind.config.ts      # Extension avec les tokens carPool
```

---

## Setup — Next.js + Design System

### Variables CSS dans globals.css

```css
/* styles/globals.css */
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&family=Geist:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');

:root {
  --cp-cocoa:       #241712;
  --cp-cocoa-2:     #3A2620;
  --cp-cocoa-3:     #5A3C32;
  --cp-cream:       #F4EBDD;
  --cp-cream-2:     #EADFCB;
  --cp-cream-3:     #DCCDB1;
  --cp-paper:       #FBF6EC;
  --cp-terra:       #C5532E;
  --cp-terra-deep:  #9A3D1F;
  --cp-ochre:       #D9923A;
  --cp-mustard:     #E8B43A;
  --cp-sage:        #5F7355;
  --cp-sage-2:      #3F4F38;
  --cp-ink:         #1A1410;
  --cp-line:        rgba(36,23,18,0.10);
  --cp-line-2:      rgba(36,23,18,0.18);
  --cp-ok:          #5F7355;
  --cp-warn:        #D9923A;
  --cp-bad:         #B0411F;

  --font-display: 'Bricolage Grotesque', 'Georgia', serif;
  --font-sans:    'Geist', system-ui, -apple-system, sans-serif;
  --font-mono:    'JetBrains Mono', ui-monospace, monospace;
}

*, *::before, *::after { box-sizing: border-box; }
body {
  font-family: var(--font-sans);
  background: var(--cp-paper);
  color: var(--cp-ink);
  -webkit-font-smoothing: antialiased;
}
```

### Extension Tailwind

```typescript
// tailwind.config.ts
import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cp: {
          cocoa:      '#241712',
          'cocoa-2':  '#3A2620',
          'cocoa-3':  '#5A3C32',
          cream:      '#F4EBDD',
          'cream-2':  '#EADFCB',
          paper:      '#FBF6EC',
          terra:      '#C5532E',
          'terra-d':  '#9A3D1F',
          ochre:      '#D9923A',
          mustard:    '#E8B43A',
          sage:       '#5F7355',
          'sage-2':   '#3F4F38',
          bad:        '#B0411F',
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        sans:    ['var(--font-sans)'],
        mono:    ['var(--font-mono)'],
      },
      borderRadius: {
        'cp': '14px',
        'cp-lg': '20px',
        'cp-xl': '28px',
      },
    },
  },
} satisfies Config
```

### layout.tsx — fonts et meta

```typescript
// app/layout.tsx
import type { Metadata } from 'next'
import { Bricolage_Grotesque, Geist, JetBrains_Mono } from 'next/font/google'
import '../styles/globals.css'

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600', '700', '800'],
  axes: ['opsz'],
})
const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500', '600'] })

export const metadata: Metadata = {
  title: 'carPool — Location de véhicules entre particuliers · Dakar · Abidjan',
  description: 'La première plateforme peer-to-peer de location de véhicules en Afrique de l\'Ouest. Phone-first, Mobile Money, hôtes vérifiés, caution en escrow.',
  openGraph: {
    title: 'carPool — Location de véhicules P2P · AOF',
    description: 'Louez ou proposez votre véhicule en toute confiance. Wave, Orange Money, KYC obligatoire.',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
    locale: 'fr_FR',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${geist.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
```

---

## Composants de brand

### CarPoolWordmark

```tsx
// components/brand/CarPoolWordmark.tsx
export function CarPoolMark({ size = 40, dark = false }: { size?: number; dark?: boolean }) {
  const fg = dark ? '#F4EBDD' : '#241712'
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <path d="M20 2 L38 20 L20 38 L2 20 Z" fill={fg} />
      <path d="M20 9 L31 20 L20 31 L9 20 Z" fill="#C5532E" />
      <circle cx="20" cy="20" r="3" fill={fg} />
    </svg>
  )
}

export function CarPoolWordmark({ size = 28, dark = false }: { size?: number; dark?: boolean }) {
  const fg = dark ? '#F4EBDD' : '#241712'
  return (
    <span className="inline-flex items-center gap-2">
      <CarPoolMark size={size} dark={dark} />
      <span
        className="font-display font-bold tracking-tight"
        style={{ fontSize: size * 0.85, color: fg, letterSpacing: '-0.04em' }}
      >
        car<span style={{ color: '#C5532E' }}>Pool</span>
      </span>
    </span>
  )
}
```

### PatternBar

```tsx
// components/brand/PatternBar.tsx
type Kind = 'chevron' | 'tri' | 'dots'

const patterns: Record<Kind, string> = {
  chevron: `
    linear-gradient(135deg, currentColor 25%, transparent 25%),
    linear-gradient(225deg, currentColor 25%, transparent 25%)`,
  tri: `
    linear-gradient(60deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%),
    linear-gradient(120deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%)`,
  dots: `radial-gradient(currentColor 1.5px, transparent 1.6px)`,
}

const sizes: Record<Kind, string> = {
  chevron: '14px 14px',
  tri: '16px 28px',
  dots: '10px 10px',
}

export function PatternBar({
  kind = 'chevron',
  color = 'var(--cp-terra)',
  height = 16,
  className = '',
}: {
  kind?: Kind
  color?: string
  height?: number
  className?: string
}) {
  return (
    <div
      className={className}
      style={{
        height,
        color,
        backgroundImage: patterns[kind],
        backgroundSize: sizes[kind],
        backgroundPosition: kind === 'chevron' ? '0 0, 7px 7px' : '0 0',
      }}
    />
  )
}
```

---

## Sections principales

### Navbar

```tsx
// components/sections/Navbar.tsx
'use client'
import { useState } from 'react'
import { CarPoolWordmark } from '../brand/CarPoolWordmark'

export function Navbar() {
  const [lang, setLang] = useState<'FR' | 'EN'>('FR')

  return (
    <nav className="sticky top-0 z-50 bg-cp-paper/95 backdrop-blur-md border-b border-[var(--cp-line)]">
      <div className="max-w-6xl mx-auto px-10 h-16 flex items-center gap-6">
        <CarPoolWordmark size={26} />

        <div className="ml-auto flex items-center gap-4">
          {/* Switch langue */}
          <div className="flex bg-cp-cream-2 rounded-full p-0.5 text-xs font-semibold">
            {(['FR', 'EN'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-3 py-1.5 rounded-full transition-all ${
                  lang === l
                    ? 'bg-cp-cocoa text-cp-cream'
                    : 'text-cp-cocoa-3 hover:text-cp-cocoa'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* CTA waitlist */}
          <a
            href="#waitlist"
            className="bg-cp-terra text-white font-semibold text-sm px-5 py-2.5 rounded-full
                       hover:bg-cp-terra-d transition-colors"
          >
            Rejoindre la liste →
          </a>
        </div>
      </div>
    </nav>
  )
}
```

### Hero

```tsx
// components/sections/Hero.tsx
import { PatternBar } from '../brand/PatternBar'
import { CarIllustration } from '../brand/CarIllustration'

export function Hero() {
  return (
    <section className="max-w-6xl mx-auto px-10 pt-20 pb-16">
      <div className="grid grid-cols-2 gap-16 items-center">
        {/* Texte */}
        <div>
          {/* Badge lancement */}
          <span className="inline-flex items-center gap-2 bg-[rgba(232,180,58,0.18)]
                           border border-[rgba(232,180,58,0.35)] text-[#7A5A0F]
                           font-mono text-xs px-3 py-1.5 rounded-full mb-6">
            ⚡ Dakar · Abidjan · Lancement juin 2026
          </span>

          <h1
            className="font-display font-semibold text-cp-cocoa leading-[1.05]"
            style={{ fontSize: 'clamp(40px, 4vw, 64px)', letterSpacing: '-0.02em' }}
          >
            Une voiture,{' '}
            <span className="text-cp-terra">deux mains</span>
            {' '}de confiance.
          </h1>

          <p className="mt-5 text-cp-cocoa-3 leading-relaxed max-w-[480px]"
             style={{ fontSize: 17 }}>
            La première plateforme peer-to-peer de location de véhicules
            en Afrique de l'Ouest. Phone-first, Mobile Money, chauffeur optionnel.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {[
              { label: 'Paiement KKiaPay', variant: 'sage' },
              { label: 'Identités vérifiées', variant: 'sage' },
              { label: 'Caution en escrow', variant: 'sage' },
            ].map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-center gap-1.5 px-3 py-1.5
                           rounded-full text-xs font-medium
                           bg-[rgba(95,115,85,0.15)] text-cp-sage-2"
              >
                ✓ {chip.label}
              </span>
            ))}
          </div>

          <div className="mt-10 flex gap-3">
            <a href="#waitlist"
               className="bg-cp-terra text-white font-semibold px-7 py-4 rounded-full
                          hover:bg-cp-terra-d transition-colors text-base">
              Je m'inscris →
            </a>
            <a href="#hosts"
               className="border border-[var(--cp-line-2)] text-cp-cocoa font-semibold
                          px-7 py-4 rounded-full hover:bg-cp-cream transition-colors text-base">
              En savoir plus
            </a>
          </div>
        </div>

        {/* Illustration */}
        <div className="relative">
          <div className="grid grid-cols-2 gap-4 bg-cp-cream rounded-3xl p-8">
            <div className="bg-white rounded-2xl p-4">
              <CarIllustration variant="sedan" color="#C5532E" />
              <p className="mt-2 font-mono text-xs text-cp-cocoa-3 text-center">
                Renault Logan · 22 000 F/j
              </p>
            </div>
            <div className="bg-white rounded-2xl p-4">
              <CarIllustration variant="suv" color="#5F7355" />
              <p className="mt-2 font-mono text-xs text-cp-cocoa-3 text-center">
                Toyota RAV4 · 55 000 F/j
              </p>
            </div>
            {/* Card flottante */}
            <div className="absolute -bottom-4 -left-4 bg-white rounded-2xl shadow-lg
                            border border-[var(--cp-line)] px-4 py-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-cp-sage flex items-center justify-center
                              text-white text-xs font-bold">W</div>
              <div>
                <p className="text-xs font-semibold text-cp-cocoa">Wave détecté</p>
                <p className="text-[10px] text-cp-cocoa-3 font-mono">+221 77 *** ** 89</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PatternBar kind="chevron" color="var(--cp-terra)" height={14} className="mt-16 opacity-30" />
    </section>
  )
}
```

### Section Propriétaires

```tsx
// components/sections/SectionHosts.tsx
const hostPoints = [
  {
    icon: '💰',
    title: 'Jusqu\'à 150 000 FCFA/mois',
    desc: 'Basé sur 5 locations/mois. Votre voiture finance son propre entretien.',
  },
  {
    icon: '🔒',
    title: 'Caution bloquée avant la remise',
    desc: 'KKiaPay bloque la caution dès la confirmation. Votre véhicule est protégé avant que vous remettiez les clés.',
  },
  {
    icon: '🚗',
    title: 'Chauffeur optionnel',
    desc: 'Vous ne voulez pas confier vos clés ? Proposez votre véhicule avec vous comme chauffeur.',
  },
]

export function SectionHosts() {
  return (
    <section id="hosts" className="bg-cp-cocoa text-cp-cream py-20 px-10">
      <div className="max-w-6xl mx-auto">
        <p className="font-mono text-xs text-[rgba(244,235,221,0.5)] uppercase tracking-widest mb-4">
          Pour les propriétaires
        </p>
        <h2 className="font-display font-semibold text-cp-cream leading-tight max-w-xl"
            style={{ fontSize: 'clamp(28px, 3vw, 40px)', letterSpacing: '-0.01em' }}>
          Votre voiture dort.{' '}
          <span className="text-cp-mustard">Elle peut rapporter.</span>
        </h2>
        <p className="mt-4 text-[rgba(244,235,221,0.75)] max-w-lg" style={{ fontSize: 16, lineHeight: 1.6 }}>
          Listez votre véhicule en 5 minutes. Choisissez vos dates,
          votre prix, votre chauffeur ou pas. KKiaPay sécurise chaque paiement.
        </p>

        <div className="mt-12 grid grid-cols-3 gap-6">
          {hostPoints.map((p) => (
            <div
              key={p.title}
              className="bg-[rgba(244,235,221,0.05)] border border-[rgba(244,235,221,0.08)]
                         rounded-2xl p-6"
            >
              <span className="text-3xl">{p.icon}</span>
              <h3 className="mt-4 font-semibold text-cp-cream" style={{ fontSize: 15 }}>
                {p.title}
              </h3>
              <p className="mt-2 text-[rgba(244,235,221,0.65)]" style={{ fontSize: 13, lineHeight: 1.6 }}>
                {p.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Encart estimation revenus */}
        <div className="mt-10 p-6 bg-[rgba(232,180,58,0.10)] border border-[rgba(232,180,58,0.25)]
                        rounded-2xl max-w-md">
          <p className="font-mono text-xs text-cp-mustard uppercase tracking-wider mb-3">
            Estimation · Logan 2019 · Dakar
          </p>
          {[
            ['5 locations/mois × 3 jours', '330 000 F brut'],
            ['Commission carPool (25%)', '- 82 500 F'],
            ['Revenus nets estimés', '247 500 F/mois'],
          ].map(([label, value], i) => (
            <div key={i} className={`flex justify-between py-2 text-sm ${
              i < 2 ? 'border-b border-[rgba(244,235,221,0.08)]' : 'font-semibold text-cp-mustard mt-1'
            }`}>
              <span className="text-[rgba(244,235,221,0.75)]">{label}</span>
              <span className="font-mono">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
```

### Section Locataires

```tsx
// components/sections/SectionGuests.tsx
const guestPoints = [
  {
    icon: '📱',
    title: 'Paiement Mobile Money',
    desc: 'Wave, Orange Money, MTN MoMo, Moov. Pas besoin de carte bancaire.',
  },
  {
    icon: '✓',
    title: 'Hôtes vérifiés',
    desc: 'Chaque propriétaire passe par un KYC avant de lister son véhicule. Photos du permis, CNI, selfie.',
  },
  {
    icon: '📷',
    title: 'Check-in photo guidé',
    desc: '6 photos de l\'état du véhicule avant et après. La caution est libérée sous 48h si tout va bien.',
  },
]

export function SectionGuests() {
  return (
    <section id="guests" className="py-20 px-10 bg-cp-paper">
      <div className="max-w-6xl mx-auto">
        <p className="font-mono text-xs text-cp-cocoa-3 uppercase tracking-widest mb-4">
          Pour les locataires
        </p>
        <h2 className="font-display font-semibold text-cp-cocoa leading-tight max-w-xl"
            style={{ fontSize: 'clamp(28px, 3vw, 40px)', letterSpacing: '-0.01em' }}>
          Louez sans galère.{' '}
          <span className="text-cp-terra">Payez en Mobile Money.</span>
        </h2>

        <div className="mt-12 grid grid-cols-3 gap-6">
          {guestPoints.map((p) => (
            <div key={p.title} className="bg-white rounded-2xl border border-[var(--cp-line)] p-6
                                          shadow-[0_1px_0_rgba(36,23,18,.03),0_8px_24px_rgba(36,23,18,.04)]">
              <span className="text-3xl">{p.icon}</span>
              <h3 className="mt-4 font-semibold text-cp-cocoa" style={{ fontSize: 15 }}>
                {p.title}
              </h3>
              <p className="mt-2 text-cp-cocoa-3" style={{ fontSize: 13, lineHeight: 1.6 }}>
                {p.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
```

---

## Formulaire Waitlist

```tsx
// components/sections/WaitlistForm.tsx
'use client'
import { useState } from 'react'
import { PatternBar } from '../brand/PatternBar'
import { WaitlistCounter } from '../ui/WaitlistCounter'

type Role = 'host' | 'guest' | 'both'
type City = 'dakar' | 'abidjan' | 'other'
const countries = [
  { code: '+221', flag: '🇸🇳', name: 'SN' },
  { code: '+225', flag: '🇨🇮', name: 'CI' },
  { code: '+229', flag: '🇧🇯', name: 'BJ' },
  { code: '+228', flag: '🇹🇬', name: 'TG' },
]

export function WaitlistForm() {
  const [countryCode, setCountryCode] = useState('+221')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<Role>('guest')
  const [city, setCity] = useState<City>('dakar')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'duplicate' | 'error'>('idle')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setStatus('loading')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: `${countryCode}${phone}`, role, city }),
      })
      const data = await res.json()
      setStatus(data.duplicate ? 'duplicate' : res.ok ? 'success' : 'error')
    } catch {
      setStatus('error')
    }
  }

  return (
    <section id="waitlist" className="py-20 px-10 bg-cp-cream">
      <PatternBar kind="dots" color="var(--cp-cocoa)" height={12} className="opacity-10 mb-16" />

      <div className="max-w-2xl mx-auto text-center">
        <WaitlistCounter />
        <h2 className="font-display font-semibold text-cp-cocoa mt-4"
            style={{ fontSize: 'clamp(26px, 3vw, 36px)', letterSpacing: '-0.01em' }}>
          Rejoignez la liste d'attente.
        </h2>
        <p className="mt-3 text-cp-cocoa-3" style={{ fontSize: 15 }}>
          Les premiers inscrits accèdent en priorité à la plateforme.
          On vous contacte sur WhatsApp dès l'ouverture.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-lg mx-auto mt-10 flex flex-col gap-5">
        {/* Téléphone */}
        <div>
          <label className="block font-mono text-xs text-cp-cocoa-3 uppercase tracking-wider mb-2">
            Numéro de téléphone
          </label>
          <div className="flex gap-2">
            <select
              value={countryCode}
              onChange={e => setCountryCode(e.target.value)}
              className="flex items-center gap-1.5 px-3 py-3.5 bg-white border border-[var(--cp-line)]
                         rounded-cp font-sans text-sm text-cp-cocoa focus:outline-none
                         focus:border-cp-cocoa cursor-pointer"
            >
              {countries.map(c => (
                <option key={c.code} value={c.code}>{c.flag} {c.code}</option>
              ))}
            </select>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="77 000 00 00"
              required
              className="flex-1 px-4 py-3.5 bg-white border border-[var(--cp-line)] rounded-cp
                         font-mono text-base text-cp-cocoa placeholder:text-cp-cocoa-3
                         focus:outline-none focus:border-cp-cocoa"
            />
          </div>
        </div>

        {/* Rôle */}
        <div>
          <label className="block font-mono text-xs text-cp-cocoa-3 uppercase tracking-wider mb-2">
            Vous êtes
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { value: 'host',  label: 'Je propose\nun véhicule' },
              { value: 'guest', label: 'Je veux\nlouer' },
              { value: 'both',  label: 'Les\ndeux' },
            ] as { value: Role; label: string }[]).map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRole(opt.value)}
                className={`py-3 px-4 rounded-cp text-sm font-semibold border transition-all text-center leading-tight
                  ${role === opt.value
                    ? 'bg-cp-cocoa text-cp-cream border-cp-cocoa'
                    : 'bg-white text-cp-cocoa border-[var(--cp-line)] hover:border-[var(--cp-line-2)]'
                  }`}
              >
                {opt.label.split('\n').map((line, i) => <span key={i} className="block">{line}</span>)}
              </button>
            ))}
          </div>
        </div>

        {/* Ville */}
        <div>
          <label className="block font-mono text-xs text-cp-cocoa-3 uppercase tracking-wider mb-2">
            Ville
          </label>
          <select
            value={city}
            onChange={e => setCity(e.target.value as City)}
            className="w-full px-4 py-3.5 bg-white border border-[var(--cp-line)] rounded-cp
                       font-sans text-base text-cp-cocoa focus:outline-none focus:border-cp-cocoa
                       appearance-none cursor-pointer"
          >
            <option value="dakar">Dakar</option>
            <option value="abidjan">Abidjan</option>
            <option value="other">Autre ville</option>
          </select>
        </div>

        {/* Consentement */}
        <p className="text-xs text-cp-cocoa-3 leading-relaxed">
          En m'inscrivant, j'accepte les{' '}
          <a href="/cgu" className="underline hover:text-cp-terra">Conditions d'utilisation</a>
          {' '}et la{' '}
          <a href="/confidentialite" className="underline hover:text-cp-terra">
            Politique de confidentialité
          </a>.
          Votre numéro est utilisé uniquement pour vous contacter via WhatsApp.
        </p>

        {/* CTA */}
        {status === 'success' ? (
          <div className="py-5 px-6 bg-[rgba(95,115,85,0.12)] border border-[rgba(95,115,85,0.25)]
                          rounded-cp-lg text-center">
            <p className="text-cp-sage-2 font-semibold">✓ Vous êtes sur la liste !</p>
            <p className="text-cp-cocoa-3 text-sm mt-1">
              On vous contacte sur WhatsApp dès l'ouverture à {city === 'dakar' ? 'Dakar' : city === 'abidjan' ? 'Abidjan' : 'votre ville'}.
            </p>
          </div>
        ) : status === 'duplicate' ? (
          <div className="py-4 px-5 bg-cp-cream-2 rounded-cp text-center text-sm text-cp-cocoa-3">
            ✓ Vous êtes déjà sur la liste — on ne vous oublie pas !
          </div>
        ) : (
          <button
            type="submit"
            disabled={status === 'loading' || !phone}
            className="w-full py-4 bg-cp-terra text-white font-semibold text-base rounded-full
                       hover:bg-cp-terra-d disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {status === 'loading' ? 'Inscription en cours…' : 'Rejoindre la liste d\'attente →'}
          </button>
        )}
      </form>
    </section>
  )
}
```

---

## API Route — stockage Supabase

```typescript
// app/api/waitlist/route.ts
import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  const { phone, role, city } = await req.json()
  const source = req.headers.get('referer') ?? 'direct'
  const utmSource = new URL(req.url).searchParams.get('utm_source') ?? null

  // Vérifier doublon
  const { data: existing } = await supabase
    .from('waitlist')
    .select('id')
    .eq('phone', phone)
    .single()

  if (existing) {
    return NextResponse.json({ duplicate: true }, { status: 200 })
  }

  // Insérer
  const { error } = await supabase.from('waitlist').insert({
    phone, role, city, source, utm_source: utmSource,
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Envoyer WhatsApp confirmation (fire and forget)
  sendWhatsAppConfirmation(phone, city).catch(console.error)

  return NextResponse.json({ success: true }, { status: 201 })
}

// lib/whatsapp.ts
async function sendWhatsAppConfirmation(phone: string, city: string) {
  const cityLabel = city === 'dakar' ? 'Dakar' : city === 'abidjan' ? 'Abidjan' : 'votre ville'
  await fetch(`https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone.replace(/^\+/, ''),
      type: 'template',
      template: {
        name: 'waitlist_confirmation',
        language: { code: 'fr' },
        components: [{
          type: 'body',
          parameters: [{ type: 'text', text: cityLabel }],
        }],
      },
    }),
  })
}
```

### Schéma Supabase

```sql
create table waitlist (
  id          uuid primary key default gen_random_uuid(),
  phone       text unique not null,
  role        text not null check (role in ('host', 'guest', 'both')),
  city        text not null,
  source      text,
  utm_source  text,
  created_at  timestamptz default now()
);

-- Row Level Security : lecture publique du count uniquement
create policy "Count public"
  on waitlist for select
  using (true);

-- Index pour le compteur
create index waitlist_created_at_idx on waitlist (created_at desc);
```

---

## Compteur live

```tsx
// components/ui/WaitlistCounter.tsx
'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
)

export function WaitlistCounter() {
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    // Lecture initiale
    supabase.from('waitlist').select('id', { count: 'exact', head: true })
      .then(({ count }) => setCount(count))

    // Realtime subscription
    const channel = supabase
      .channel('waitlist-count')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'waitlist' },
        () => setCount(prev => (prev ?? 0) + 1))
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  if (!count) return null

  return (
    <div className="inline-flex items-center gap-2 bg-white border border-[var(--cp-line)]
                    rounded-full px-4 py-2 text-sm font-medium text-cp-cocoa-3">
      <span className="w-2 h-2 rounded-full bg-cp-sage animate-pulse" />
      <span className="font-mono font-semibold text-cp-cocoa">{count}</span>
      {' '}personnes déjà inscrites
    </div>
  )
}
```

---

## Déploiement Vercel

```bash
# Variables d'environnement à configurer dans Vercel
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
WHATSAPP_TOKEN=EAAx...
WHATSAPP_PHONE_ID=123456789
```

```json
// vercel.json
{
  "buildCommand": "next build",
  "outputDirectory": ".next",
  "framework": "nextjs",
  "regions": ["cdg1"]
}
```

`cdg1` = Paris — latence minimale depuis l'AOF (Dakar ~40ms, Abidjan ~50ms).

---

## Checklist go-live

```
Build :
- [ ] next build sans erreurs ni warnings TypeScript
- [ ] Score Lighthouse mobile ≥ 90 (performance, SEO, accessibilité, best practices)
- [ ] Score Lighthouse desktop ≥ 95

Design :
- [ ] Palette Earth uniquement — aucune couleur hors design system
- [ ] Fonts chargées : Bricolage Grotesque, Geist, JetBrains Mono
- [ ] PatternBars visibles (chevron, dots, tri)
- [ ] Illustrations CarIllustration rendues correctement

Fonctionnel :
- [ ] Formulaire testé sur Android Chrome (device physique)
- [ ] Inscription → confirmation WhatsApp reçue en < 30s
- [ ] Doublon géré (pas de double insertion)
- [ ] Compteur live se met à jour après inscription
- [ ] Switch FR/EN visible (contenu EN en Phase 3)

SEO / Partage :
- [ ] Preview WhatsApp correcte (og:image 1200×630 + titre + description)
- [ ] Preview iMessage / Twitter correcte
- [ ] `robots.txt` et `sitemap.xml` générés
- [ ] Canonical URL configurée

Analytics :
- [ ] Plausible actif — events `page_view` et `waitlist_submit` trackés
- [ ] Paramètres UTM capturés dans Supabase

Légal :
- [ ] Page CGU accessible
- [ ] Page Politique de confidentialité accessible
- [ ] Consentement explicite avant soumission du formulaire
```