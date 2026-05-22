type EventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, opts?: { props?: EventProps }) => void;
  }
}

export function trackEvent(name: string, props?: EventProps) {
  if (typeof window === 'undefined') return;
  window.plausible?.(name, props ? { props } : undefined);
}
