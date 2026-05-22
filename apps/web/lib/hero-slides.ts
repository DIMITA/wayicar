import type { Persona } from '@/lib/routes';

export type Slide = {
  src: string;
  alt: { fr: string; en: string };
  focal?: string;
};

export const heroSlides: Record<Persona, Slide[]> = {
  host: [
    {
      src: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Berline propre garée dans une rue urbaine ensoleillée',
        en: 'Clean sedan parked on a sunny urban street',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1551244072-5d12893278ab?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Remise de clés de voiture entre deux mains',
        en: 'Car keys being handed over between two people',
      },
      focal: 'center 50%',
    },
    {
      src: 'https://images.unsplash.com/photo-1556742393-d75f468bfcb0?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Smartphone affichant une notification de paiement Mobile Money',
        en: 'Smartphone showing a Mobile Money payment notification',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Voiture moderne stationnée dans une avenue urbaine',
        en: 'Modern car parked along an urban avenue',
      },
    },
  ],
  guest: [
    {
      src: 'https://images.unsplash.com/photo-1626668893632-6f3a4466d22f?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Couple chargeant des bagages dans une voiture, prêt à partir',
        en: 'Couple loading luggage into a car, ready to leave',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1485290334039-a3c69043e517?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Conducteur souriant au volant sur une route ensoleillée',
        en: 'Smiling driver at the wheel on a sunny road',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1493238792000-8113da705763?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Smartphone affichant une navigation GPS dans une voiture',
        en: 'Smartphone displaying GPS navigation in a car',
      },
      focal: 'center 55%',
    },
    {
      src: 'https://images.unsplash.com/photo-1502635385003-ee1e6a1a742d?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Route côtière panoramique au coucher du soleil',
        en: 'Scenic coastal road at sunset',
      },
    },
  ],
};
