import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import './globals.css';

const text = localFont({
  variable: '--police-texte',
  src: [
    { path: '../fonts/Inter-Regular.otf', weight: '400' },
    { path: '../fonts/Inter-Medium.otf', weight: '500' },
    { path: '../fonts/Inter-SemiBold.otf', weight: '600' },
  ],
});
const title = localFont({
  variable: '--police-titre',
  src: [
    { path: '../fonts/Poppins-Medium.ttf', weight: '500' },
    { path: '../fonts/Poppins-SemiBold.ttf', weight: '600' },
  ],
});

export const metadata: Metadata = {
  title: { default: 'Administration Wayicar', template: '%s · Administration Wayicar' },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Lire les en-têtes rend chaque page à la demande : le nonce de la politique de contenu y est neuf.
  await headers();
  return (
    <html lang="fr" className={`${text.variable} ${title.variable}`}>
      <body>{children}</body>
    </html>
  );
}
