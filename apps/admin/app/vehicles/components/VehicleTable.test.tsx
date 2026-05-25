import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VehicleTable } from './VehicleTable';

const baseRow = {
  id: 'v1',
  make: 'Toyota',
  model: 'RAV4',
  year: 2018,
  dailyPriceFcfa: 25000,
  pickupAddress: 'Plateau, Dakar',
  hostName: 'Awa Diallo',
  thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
  createdAt: '2026-05-25T10:00:00Z',
};

describe('VehicleTable', () => {
  it('renders empty state when items list is empty', () => {
    render(<VehicleTable items={[]} />);
    expect(screen.getByText(/Aucune annonce en attente/i)).toBeInTheDocument();
  });

  it('renders a row per item', () => {
    render(<VehicleTable items={[baseRow, { ...baseRow, id: 'v2', model: 'Hilux' }]} />);
    expect(screen.getByText('Toyota RAV4 2018')).toBeInTheDocument();
    expect(screen.getByText('Toyota Hilux 2018')).toBeInTheDocument();
  });

  it('links each row to the detail page', () => {
    render(<VehicleTable items={[baseRow]} />);
    const link = screen.getByRole('link', { name: /Examiner/i });
    expect(link).toHaveAttribute('href', '/vehicles/v1');
  });
});
