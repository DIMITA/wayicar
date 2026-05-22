import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { WaitlistForm } from './WaitlistForm';

afterEach(cleanup);

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const submitMock = vi.fn();
vi.mock('@/app/actions/waitlist', () => ({
  submitWaitlist: (...args: any[]) => submitMock(...args),
}));

describe('WaitlistForm', () => {
  it('renders three required fields and submit', () => {
    render(<WaitlistForm locale="fr" initialRole="host" />);
    expect(screen.getByLabelText(/form.phoneLabel/)).toBeInTheDocument();
    expect(screen.getByLabelText(/form.cityLabel/)).toBeInTheDocument();
    expect(screen.getByText(/form.submit/)).toBeInTheDocument();
  });

  it('shows error when phone is empty and submit clicked', async () => {
    render(<WaitlistForm locale="fr" initialRole="host" />);
    fireEvent.click(screen.getByText(/form.submit/));
    await waitFor(() => {
      expect(screen.getByText('form.errorRequired')).toBeInTheDocument();
    });
  });

  it('calls submitWaitlist with normalized payload on valid input', async () => {
    submitMock.mockResolvedValueOnce({ ok: true, alreadyRegistered: false });
    render(<WaitlistForm locale="fr" initialRole="host" />);
    fireEvent.change(screen.getByLabelText(/form.phoneLabel/), { target: { value: '+221771234567' } });
    fireEvent.change(screen.getByLabelText(/form.cityLabel/), { target: { value: 'dakar' } });
    fireEvent.click(screen.getByText(/form.submit/));
    await waitFor(() => {
      expect(submitMock).toHaveBeenCalled();
    });
    const arg = submitMock.mock.calls[0][0];
    expect(arg.phone).toBe('+221771234567');
    expect(arg.role).toBe('host');
    expect(arg.city).toBe('dakar');
    expect(arg.locale).toBe('fr');
  });
});
