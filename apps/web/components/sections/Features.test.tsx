import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Features } from './Features';

const items = [
  { title: 'Identités vérifiées', body: 'KYC body', image: 'https://x/1', alt: 'KYC alt' },
  { title: 'Caution KKiaPay',     body: 'Escrow body', image: 'https://x/2', alt: 'Escrow alt' },
  { title: 'Chauffeur optionnel', body: 'Driver body', image: 'https://x/3', alt: 'Driver alt' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} alt={props.alt} />,
}));

describe('Features', () => {
  it('renders 3 features with their titles', () => {
    render(<Features />);
    expect(screen.getByText('Identités vérifiées')).toBeInTheDocument();
    expect(screen.getByText('Caution KKiaPay')).toBeInTheDocument();
    expect(screen.getByText('Chauffeur optionnel')).toBeInTheDocument();
  });

  it('renders 3 images with non-empty alt', () => {
    render(<Features />);
    expect(screen.getByAltText('KYC alt')).toBeInTheDocument();
    expect(screen.getByAltText('Escrow alt')).toBeInTheDocument();
    expect(screen.getByAltText('Driver alt')).toBeInTheDocument();
  });
});
