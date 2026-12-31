import { PaymentLineKind as K } from '../../bookings/domain/booking-price';
import {
  assertBalanced,
  bookingFinancials,
  chargePosting,
  depositSettlementPosting,
  LedgerAccount as A,
  LedgerLine,
  LedgerMovement as M,
  netSubtotal,
  ownerBalance,
  payoutPosting,
  refundPosting,
  ownerProviderFee,
} from './ledger';
import { ruleCode } from './rule-code.spec-helper';

const parties = { bookingId: 'b1', ownerId: 'owner', renterId: 'renter' };
const sum = (lines: LedgerLine[]) => lines.reduce((total, line) => total + line.amount, 0);
const balanceOf = (lines: LedgerLine[], account: A) =>
  sum(lines.filter((line) => line.account === account));

/** Location 70 000 + options 5 000, frais 3 000, caution 50 000, commission 25 %. */
const bookingCharge = () =>
  chargePosting(parties, {
    lines: [
      { kind: K.Rental, amount: 70_000 },
      { kind: K.Options, amount: 5_000 },
      { kind: K.ServiceFee, amount: 3_000 },
      { kind: K.Deposit, amount: 50_000 },
    ],
    commissionPercent: 25,
    netSubtotalBefore: 0,
  });

describe('chargePosting : encaissement d’une réservation (D-001, RG-PAY-03)', () => {
  it('encaisse le total au prestataire et ventile location, commission, frais et caution', () => {
    const lines = bookingCharge();
    expect(balanceOf(lines, A.PspClearing)).toBe(128_000);
    expect(balanceOf(lines, A.OwnerPayable)).toBe(-56_250);
    expect(balanceOf(lines, A.PlatformCommission)).toBe(-18_750);
    expect(balanceOf(lines, A.PlatformServiceFee)).toBe(-3_000);
    expect(balanceOf(lines, A.DepositEscrow)).toBe(-50_000);
  });

  it('est équilibrée et porte les mouvements demandés', () => {
    const lines = bookingCharge();
    expect(sum(lines)).toBe(0);
    expect(new Set(lines.map((line) => line.movement))).toEqual(
      new Set([
        M.RentalCollected,
        M.ServiceFeeCollected,
        M.DepositCollected,
        M.PlatformCommission,
        M.OwnerEarning,
      ]),
    );
  });

  it('rattache la caution au locataire et le dû au propriétaire', () => {
    const lines = bookingCharge();
    expect(lines.find((l) => l.account === A.DepositEscrow)?.partyId).toBe('renter');
    expect(lines.find((l) => l.account === A.OwnerPayable)?.partyId).toBe('owner');
    expect(lines.every((l) => l.bookingId === 'b1')).toBe(true);
  });

  it('omet les lignes nulles (ni frais ni caution)', () => {
    const lines = chargePosting(parties, {
      lines: [{ kind: K.Rental, amount: 35_000 }],
      commissionPercent: 25,
      netSubtotalBefore: 0,
    });
    expect(lines.every((line) => line.amount !== 0)).toBe(true);
    expect(lines.map((line) => line.account).sort()).toEqual(
      [A.OwnerPayable, A.PlatformCommission, A.PspClearing].sort(),
    );
  });

  it('calcule la commission sur le cumul : un supplément n’accumule pas d’arrondis', () => {
    const first = chargePosting(parties, {
      lines: [{ kind: K.Rental, amount: 10_001 }],
      commissionPercent: 25,
      netSubtotalBefore: 0,
    });
    const supplement = chargePosting(parties, {
      lines: [{ kind: K.Rental, amount: 10_001 }],
      commissionPercent: 25,
      netSubtotalBefore: 10_001,
    });
    expect(-balanceOf([...first, ...supplement], A.PlatformCommission)).toBe(5_001);
  });
});

describe('refundPosting : remboursement (MFC-06D)', () => {
  it('annule la part du propriétaire et la commission au prorata, rend frais et caution', () => {
    const refund = refundPosting(parties, {
      lines: [
        { kind: K.Rental, amount: 37_500 },
        { kind: K.ServiceFee, amount: 0 },
        { kind: K.Deposit, amount: 50_000 },
      ],
      commissionPercent: 25,
      netSubtotalBefore: 75_000,
    });
    const all = [...bookingCharge(), ...refund];
    expect(sum(refund)).toBe(0);
    expect(balanceOf(all, A.PspClearing)).toBe(40_500);
    expect(-balanceOf(all, A.OwnerPayable)).toBe(28_125);
    expect(-balanceOf(all, A.PlatformCommission)).toBe(9_375);
    expect(balanceOf(all, A.DepositEscrow)).toBe(0);
    expect(refund.filter((l) => l.movement === M.DepositReleased)).toHaveLength(2);
    expect(refund.some((l) => l.movement === M.Refund)).toBe(true);
  });

  it('un remboursement intégral ramène tout à zéro', () => {
    const refund = refundPosting(parties, {
      lines: [
        { kind: K.Rental, amount: 70_000 },
        { kind: K.Options, amount: 5_000 },
        { kind: K.ServiceFee, amount: 3_000 },
        { kind: K.Deposit, amount: 50_000 },
      ],
      commissionPercent: 25,
      netSubtotalBefore: 75_000,
    });
    const all = [...bookingCharge(), ...refund];
    for (const account of Object.values(A)) expect(balanceOf(all, account)).toBe(0);
  });

  it('refuse de rembourser plus de location que l’encaissé net', () => {
    expect(
      ruleCode(() =>
        refundPosting(parties, {
          lines: [{ kind: K.Rental, amount: 75_001 }],
          commissionPercent: 25,
          netSubtotalBefore: 75_000,
        }),
      ),
    ).toBe('REFUND_EXCEEDS_COLLECTED');
  });
});

describe('depositSettlementPosting : restitution ou retenue de caution (D-001, MFC-06C)', () => {
  it('restitue au locataire et verse la retenue au propriétaire', () => {
    const lines = depositSettlementPosting(parties, {
      depositAmount: 50_000,
      retainedAmount: 20_000,
    });
    const all = [...bookingCharge(), ...lines];
    expect(sum(lines)).toBe(0);
    expect(balanceOf(all, A.DepositEscrow)).toBe(0);
    expect(balanceOf(all, A.PspClearing)).toBe(98_000);
    expect(-balanceOf(all, A.OwnerPayable)).toBe(76_250);
    expect(lines.filter((l) => l.movement === M.DepositRetained)).toHaveLength(2);
    expect(lines.filter((l) => l.movement === M.DepositReleased)).toHaveLength(2);
  });

  it('restitution intégrale : rien pour le propriétaire', () => {
    const lines = depositSettlementPosting(parties, { depositAmount: 50_000, retainedAmount: 0 });
    expect(lines.some((line) => line.account === A.OwnerPayable)).toBe(false);
  });

  it('refuse une retenue supérieure à la caution', () => {
    expect(
      ruleCode(() =>
        depositSettlementPosting(parties, { depositAmount: 50_000, retainedAmount: 50_001 }),
      ),
    ).toBe('DEPOSIT_RETENTION_INVALID');
  });
});

describe('payoutPosting : versement au propriétaire (MFC-06E)', () => {
  const items = [
    { bookingId: 'b1', amount: 56_250 },
    { bookingId: 'b2', amount: -10_000 },
  ];

  it('réserve le dû de chaque réservation, solde net en transit', () => {
    const lines = payoutPosting('INITIATED', 'owner', items);
    expect(sum(lines)).toBe(0);
    expect(balanceOf(lines, A.OwnerPayable)).toBe(46_250);
    expect(balanceOf(lines, A.PayoutsInTransit)).toBe(-46_250);
    expect(lines.filter((l) => l.account === A.OwnerPayable).map((l) => l.bookingId)).toEqual([
      'b1',
      'b2',
    ]);
  });

  it('versement exécuté : sort du prestataire', () => {
    const all = [
      ...payoutPosting('INITIATED', 'owner', items),
      ...payoutPosting('SUCCEEDED', 'owner', items),
    ];
    expect(balanceOf(all, A.PayoutsInTransit)).toBe(0);
    expect(balanceOf(all, A.PspClearing)).toBe(-46_250);
  });

  it('versement échoué : le dû revient au propriétaire', () => {
    const all = [
      ...payoutPosting('INITIATED', 'owner', items),
      ...payoutPosting('FAILED', 'owner', items),
    ];
    for (const account of Object.values(A)) expect(balanceOf(all, account)).toBe(0);
    expect(
      payoutPosting('FAILED', 'owner', items).every((l) => l.movement === M.PayoutReversed),
    ).toBe(true);
  });
});

describe('soldes lus dans le journal', () => {
  it('netSubtotal : location et options encaissées nettes des remboursements', () => {
    const refund = refundPosting(parties, {
      lines: [{ kind: K.Rental, amount: 30_000 }],
      commissionPercent: 25,
      netSubtotalBefore: 75_000,
    });
    expect(netSubtotal([...bookingCharge(), ...refund])).toBe(45_000);
  });

  it('ownerBalance : dû au propriétaire, retenue de caution et versements compris', () => {
    const all = [
      ...bookingCharge(),
      ...depositSettlementPosting(parties, { depositAmount: 50_000, retainedAmount: 10_000 }),
      ...payoutPosting('INITIATED', 'owner', [{ bookingId: 'b1', amount: 60_000 }]),
    ];
    expect(ownerBalance(all)).toBe(6_250);
  });
});

describe('assertBalanced', () => {
  it('refuse une écriture déséquilibrée', () => {
    const lines: LedgerLine[] = [
      { account: A.PspClearing, movement: M.Refund, amount: 10, partyId: null, bookingId: 'b1' },
    ];
    expect(ruleCode(() => assertBalanced(lines))).toBe('LEDGER_UNBALANCED');
  });

  it('refuse un montant non entier', () => {
    const lines: LedgerLine[] = [
      { account: A.PspClearing, movement: M.Refund, amount: 0.5, partyId: null, bookingId: 'b1' },
      { account: A.OwnerPayable, movement: M.Refund, amount: -0.5, partyId: null, bookingId: 'b1' },
    ];
    expect(ruleCode(() => assertBalanced(lines))).toBe('LEDGER_UNBALANCED');
  });
});

describe('bookingFinancials : bilan d’une réservation lu dans le journal (MFC-06F, dette MFC-05)', () => {
  it('reflète un remboursement partiel et une retenue de caution', () => {
    const entries = [
      ...bookingCharge(),
      ...refundPosting(parties, {
        lines: [{ kind: K.Rental, amount: 37_500 }],
        commissionPercent: 25,
        netSubtotalBefore: 75_000,
      }),
      ...depositSettlementPosting(parties, { depositAmount: 50_000, retainedAmount: 20_000 }),
      ...payoutPosting('INITIATED', 'owner', [{ bookingId: 'b1', amount: 30_000 }]),
    ];
    expect(bookingFinancials(entries)).toEqual({
      collected: { rental: 75_000, serviceFee: 3_000, deposit: 50_000, total: 128_000 },
      refunded: { rental: 37_500, serviceFee: 0, deposit: 30_000, total: 67_500 },
      deposit: { collected: 50_000, released: 30_000, retained: 20_000, held: 0 },
      platform: { commission: 9_375, serviceFee: 3_000, providerFee: 0 },
      owner: {
        earned: 28_125,
        providerFee: 0,
        depositRetained: 20_000,
        paidOut: 30_000,
        balance: 18_125,
      },
    });
  });

  it('un versement échoué ne compte pas comme versé', () => {
    const entries = [
      ...bookingCharge(),
      ...payoutPosting('INITIATED', 'owner', [{ bookingId: 'b1', amount: 56_250 }]),
      ...payoutPosting('FAILED', 'owner', [{ bookingId: 'b1', amount: 56_250 }]),
    ];
    expect(bookingFinancials(entries).owner).toEqual({
      earned: 56_250,
      providerFee: 0,
      depositRetained: 0,
      paidOut: 0,
      balance: 56_250,
    });
  });
});

describe('frais du prestataire, supportés par le propriétaire', () => {
  const rental = (amount: number) => [{ kind: K.Rental, amount }];
  const who = { bookingId: 'b1', ownerId: 'o1', renterId: 'r1' };
  const collect = (amount: number, providerFee: number) =>
    chargePosting(who, {
      lines: rental(amount),
      commissionPercent: 25,
      netSubtotalBefore: 0,
      providerFee,
    });

  it('déduits du dû au propriétaire, la commission ne change pas', () => {
    const entries = collect(100_000, 1_900);
    const { owner, platform, collected } = bookingFinancials(entries);
    expect(collected.total).toBe(100_000);
    expect(platform).toMatchObject({ commission: 25_000, providerFee: 0 });
    expect(owner).toMatchObject({ earned: 75_000, providerFee: 1_900, balance: 73_100 });
    expect(netSubtotal(entries)).toBe(100_000);
  });

  it('location entièrement remboursée : la plateforme les prend, le propriétaire ne doit rien', () => {
    const entries = collect(100_000, 1_900);
    const refund = refundPosting(who, {
      lines: rental(100_000),
      commissionPercent: 25,
      netSubtotalBefore: 100_000,
      ownerProviderFee: ownerProviderFee(entries),
    });
    const { owner, platform } = bookingFinancials([...entries, ...refund]);
    expect(owner).toMatchObject({ earned: 0, providerFee: 0, balance: 0 });
    expect(platform.providerFee).toBe(1_900);
  });

  it('remboursement partiel : le propriétaire garde sa part, frais déduits', () => {
    const entries = collect(100_000, 1_900);
    const refund = refundPosting(who, {
      lines: rental(50_000),
      commissionPercent: 25,
      netSubtotalBefore: 100_000,
      ownerProviderFee: ownerProviderFee(entries),
    });
    expect(bookingFinancials([...entries, ...refund]).owner.balance).toBe(37_500 - 1_900);
  });
});
