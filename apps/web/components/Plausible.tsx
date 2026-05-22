import Script from 'next/script';

export function Plausible() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!domain || domain === 'localhost') return null;
  return (
    <Script
      strategy="afterInteractive"
      defer
      data-domain={domain}
      src="https://plausible.io/js/script.tagged-events.js"
    />
  );
}
