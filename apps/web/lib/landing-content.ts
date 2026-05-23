// apps/web/lib/landing-content.ts

export type Step = {
  num: string;       // '01' to '04'
  icon: string;      // emoji
  title: string;
  body: string;
};

export type Feature = {
  title: string;
  body: string;
  image: string;     // absolute URL (Unsplash)
  alt: string;       // localized alt text
};

export type UseCase = {
  emoji: string;
  title: string;
  body: string;
};

export type FAQItem = {
  q: string;
  a: string;
};
