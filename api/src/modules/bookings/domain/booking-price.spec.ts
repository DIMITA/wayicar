import { bookingPrice, paymentLines, PaymentLineKind } from './booking-price';
import { ruleCode } from './rule-code.spec-helper';

const quote = { totalAmount: 108_000, optionsAmount: 3_000 };

describe('bookingPrice (MFC-05A §4, RG-PAY-03, D-001)', () => {
  it('détaille location, options, frais, caution et part du propriétaire', () => {
    expect(
      bookingPrice({
        quote,
        depositAmount: 100_000,
        commissionPercent: 25,
        renterServiceFeePercent: 0,
      }),
    ).toEqual({
      currency: 'XOF',
      rentalAmount: 105_000,
      optionsAmount: 3_000,
      subtotal: 108_000,
      renterServiceFeePercent: 0,
      serviceFeeAmount: 0,
      depositAmount: 100_000,
      totalAmount: 208_000,
      commissionPercent: 25,
      commissionAmount: 27_000,
      ownerPayoutAmount: 81_000,
    });
  });

  it('ajoute des frais de service locataire configurés, arrondis au franc', () => {
    const price = bookingPrice({
      quote: { totalAmount: 35_001, optionsAmount: 0 },
      depositAmount: 0,
      commissionPercent: 25,
      renterServiceFeePercent: 5,
    });
    expect(price.serviceFeeAmount).toBe(1_750);
    expect(price.totalAmount).toBe(36_751);
    expect(price.commissionAmount).toBe(8_750);
    expect(price.ownerPayoutAmount).toBe(26_251);
  });

  it('donne toujours des entiers', () => {
    const price = bookingPrice({
      quote: { totalAmount: 33_333, optionsAmount: 0 },
      depositAmount: 50_000,
      commissionPercent: 15,
      renterServiceFeePercent: 3,
    });
    for (const value of Object.values(price)) {
      if (typeof value === 'number') expect(Number.isInteger(value)).toBe(true);
    }
    expect(price.commissionAmount + price.ownerPayoutAmount).toBe(price.subtotal);
  });

  it.each([-1, 101])('refuse une commission de %s %%', (commissionPercent) => {
    expect(
      ruleCode(() =>
        bookingPrice({ quote, depositAmount: 0, commissionPercent, renterServiceFeePercent: 0 }),
      ),
    ).toBe('BOOKING_PRICING_CONFIG_INVALID');
  });

  it('refuse une caution négative', () => {
    expect(
      ruleCode(() =>
        bookingPrice({
          quote,
          depositAmount: -5,
          commissionPercent: 25,
          renterServiceFeePercent: 0,
        }),
      ),
    ).toBe('BOOKING_PRICING_CONFIG_INVALID');
  });
});

describe('paymentLines (MFC-06A §4)', () => {
  it('sépare location, options, frais et caution, sans ligne vide sauf la location', () => {
    const price = bookingPrice({
      quote,
      depositAmount: 100_000,
      commissionPercent: 25,
      renterServiceFeePercent: 0,
    });
    expect(paymentLines(price)).toEqual([
      { kind: PaymentLineKind.Rental, amount: 105_000 },
      { kind: PaymentLineKind.Options, amount: 3_000 },
      { kind: PaymentLineKind.Deposit, amount: 100_000 },
    ]);
  });

  it('la somme des lignes égale le total à payer', () => {
    const price = bookingPrice({
      quote,
      depositAmount: 20_000,
      commissionPercent: 25,
      renterServiceFeePercent: 4,
    });
    const lines = paymentLines(price);
    expect(lines.map((line) => line.kind)).toContain(PaymentLineKind.ServiceFee);
    expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(price.totalAmount);
  });
});
