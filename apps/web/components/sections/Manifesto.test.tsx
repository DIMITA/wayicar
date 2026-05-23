import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Manifesto } from './Manifesto';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      heading: 'Pourquoi maintenant',
      body1: 'AOF mérite mieux',
      body2: 'Trois choses',
      body3: "Pas d'abonnement",
      signature: '— Équipe carPool',
      image: 'https://x/manifesto',
      imageAlt: 'Rue urbaine',
    };
    return map[key] ?? key;
  },
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} alt={props.alt} />,
}));

describe('Manifesto', () => {
  it('renders heading and all 3 body paragraphs', () => {
    render(<Manifesto />);
    expect(screen.getByText('Pourquoi maintenant')).toBeInTheDocument();
    expect(screen.getByText('AOF mérite mieux')).toBeInTheDocument();
    expect(screen.getByText('Trois choses')).toBeInTheDocument();
    expect(screen.getByText("Pas d'abonnement")).toBeInTheDocument();
  });

  it('renders the manifesto image with non-empty alt', () => {
    render(<Manifesto />);
    expect(screen.getByAltText('Rue urbaine')).toBeInTheDocument();
  });
});
