import { bookingFinancials, chargePosting, LedgerAccount, LedgerMovement } from './ledger';
import { PaymentLineKind } from '../../bookings/domain/booking-price';
import { ruleCode } from './rule-code.spec-helper';
import {
  assertAdjustable,
  assertTopUpAllowed,
  assertUsable,
  assertWithdrawable,
  changeWalletStatus,
  walletBalance,
  walletCreditPosting,
  walletDebitPosting,
  walletPosting,
  WalletMovement,
  WalletStatus,
} from './wallet';

const USER = 'user-1';
const LIMITS = { min: 500, max: 200_000, maxBalance: 500_000 };

describe('Wallet (MFC-06B)', () => {
  it('calcule le solde depuis le journal, jamais depuis un chiffre stocké', () => {
    const entries = [
      ...walletCreditPosting(WalletMovement.TopUp, USER, 50_000),
      ...walletDebitPosting(WalletMovement.Payment, USER, 20_000),
      ...walletCreditPosting(WalletMovement.Payout, 'autre', 9_000),
    ];
    expect(walletBalance(entries, USER)).toBe(30_000);
  });

  it('équilibre chaque écriture', () => {
    for (const movement of Object.values(WalletMovement)) {
      const lines = walletPosting(movement, USER, 1_000);
      expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(0);
    }
  });

  it('impute les frais de rechargement à Wayicar, le client reçoit le montant payé', () => {
    const lines = walletCreditPosting(WalletMovement.TopUp, USER, 10_000, { providerFee: 190 });
    expect(walletBalance(lines, USER)).toBe(10_000);
    expect(lines).toContainEqual(
      expect.objectContaining({ account: LedgerAccount.ProviderFees, amount: 190 }),
    );
    expect(
      lines
        .filter((line) => line.account === LedgerAccount.PspClearing)
        .reduce((sum, line) => sum + line.amount, 0),
    ).toBe(9_810);
  });

  it('ne change pas le bilan de la réservation payée avec le wallet', () => {
    const parties = { bookingId: 'b', ownerId: 'o', renterId: USER };
    const charge = chargePosting(parties, {
      lines: [{ kind: PaymentLineKind.Rental, amount: 40_000 }],
      commissionPercent: 25,
      netSubtotalBefore: 0,
    });
    const wallet = walletDebitPosting(WalletMovement.Payment, USER, 40_000, { bookingId: 'b' });
    expect(bookingFinancials([...charge, ...wallet])).toEqual(bookingFinancials(charge));
    const cash = [...charge, ...wallet].filter((l) => l.account === LedgerAccount.PspClearing);
    expect(cash.reduce((sum, line) => sum + line.amount, 0)).toBe(0);
  });

  it('refuse un débit supérieur au solde', () => {
    expect(ruleCode(() => assertUsable(WalletStatus.Active, 999, 1_000))).toBe(
      'WALLET_BALANCE_INSUFFICIENT',
    );
    expect(() => assertUsable(WalletStatus.Active, 1_000, 1_000)).not.toThrow();
  });

  it.each([WalletStatus.Suspended, WalletStatus.UnderReview, WalletStatus.Closed])(
    'bloque les débits quand le wallet est %s',
    (status) => {
      expect(ruleCode(() => assertUsable(status, 10_000, 1_000))).toBe('WALLET_UNAVAILABLE');
    },
  );

  it.each([
    [499, 0, 'WALLET_AMOUNT_OUT_OF_RANGE'],
    [200_001, 0, 'WALLET_AMOUNT_OUT_OF_RANGE'],
    [1_000.5, 0, 'WALLET_AMOUNT_OUT_OF_RANGE'],
    [100_000, 400_001, 'WALLET_BALANCE_CAP_EXCEEDED'],
  ])('refuse un rechargement de %s avec un solde de %s', (amount, balance, code) => {
    expect(
      ruleCode(() => assertTopUpAllowed(WalletStatus.Active, { amount, balance }, LIMITS)),
    ).toBe(code);
  });

  it('plafonne les retraits sur 24 heures, retraits en cours compris', () => {
    const limits = { min: 500, maxPerDay: 100_000 };
    const request = { amount: 40_000, balance: 90_000, withdrawnToday: 60_000 };
    expect(() => assertWithdrawable(WalletStatus.Active, request, limits)).not.toThrow();
    expect(
      ruleCode(() =>
        assertWithdrawable(WalletStatus.Active, { ...request, amount: 40_001 }, limits),
      ),
    ).toBe('WALLET_WITHDRAWAL_CAP_EXCEEDED');
  });

  it('refuse un ajustement nul ou qui rendrait le solde négatif', () => {
    expect(ruleCode(() => assertAdjustable(1_000, 0))).toBe('WALLET_ADJUSTMENT_INVALID');
    expect(ruleCode(() => assertAdjustable(1_000, -1_001))).toBe('WALLET_BALANCE_INSUFFICIENT');
    expect(() => assertAdjustable(1_000, -1_000)).not.toThrow();
  });

  it('ne ferme qu’un wallet vide et ne rouvre jamais un wallet fermé', () => {
    expect(ruleCode(() => changeWalletStatus(WalletStatus.Active, WalletStatus.Closed, 1))).toBe(
      'WALLET_NOT_EMPTY',
    );
    expect(changeWalletStatus(WalletStatus.Suspended, WalletStatus.Closed, 0)).toBe(
      WalletStatus.Closed,
    );
    expect(ruleCode(() => changeWalletStatus(WalletStatus.Closed, WalletStatus.Active, 0))).toBe(
      'WALLET_TRANSITION_FORBIDDEN',
    );
  });

  it('distingue les mouvements du wallet de ceux de la réservation', () => {
    const bookingMovements = Object.values(LedgerMovement) as string[];
    for (const movement of Object.values(WalletMovement)) {
      expect(bookingMovements).toContain(movement);
      expect(movement.startsWith('WALLET_')).toBe(true);
    }
  });
});
