import { WalletMovement } from './wallet';
import { creditStates, CreditGrant, creditTotal, extendedExpiry } from './wallet-credit';

const DAY = 86_400_000;
const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * DAY);

const grant = (
  id: string,
  amount: number,
  grantedDay: number,
  validityDays: number | null,
): CreditGrant => ({
  id,
  amount,
  grantedAt: day(grantedDay),
  validityDays,
  expiresAt: validityDays === null ? null : day(grantedDay + validityDays),
});

const move = (
  type: WalletMovement,
  amount: number,
  { sourceId = 'source', bookingId = null as string | null } = {},
) => ({ type, amount, sourceId, bookingId });

const granted = (id: string, amount: number) =>
  move(WalletMovement.Credit, amount, { sourceId: id });

describe('Avoirs du wallet (MFC-06D)', () => {
  const long = grant('long', 10_000, 0, 365);
  const short = grant('short', 5_000, 1, 30);

  const remaining = (credits: CreditGrant[], moves: Parameters<typeof creditStates>[1]) =>
    Object.fromEntries(creditStates(credits, moves).map((state) => [state.id, state.remaining]));

  it('dépense d’abord l’avoir qui expire le premier, puis l’argent de l’utilisateur', () => {
    const moves = [
      move(WalletMovement.TopUp, 20_000),
      granted('long', 10_000),
      granted('short', 5_000),
      move(WalletMovement.Payment, -7_000, { bookingId: 'b1' }),
    ];
    expect(remaining([long, short], moves)).toEqual({ long: 8_000, short: 0 });
    const second = move(WalletMovement.Payment, -20_000, { bookingId: 'b2' });
    expect(remaining([long, short], [...moves, second])).toEqual({ long: 0, short: 0 });
  });

  it('garde un avoir sans date de fin pour la fin', () => {
    const forever = grant('forever', 4_000, 0, null);
    const moves = [
      granted('forever', 4_000),
      granted('short', 5_000),
      move(WalletMovement.Payment, -6_000, { bookingId: 'b1' }),
    ];
    expect(remaining([forever, short], moves)).toEqual({ forever: 3_000, short: 0 });
  });

  it('ne touche pas aux avoirs lors d’un retrait ou d’une correction, sauf solde trop bas', () => {
    const moves = [
      move(WalletMovement.TopUp, 3_000),
      granted('short', 5_000),
      move(WalletMovement.Withdrawal, -3_000),
    ];
    expect(remaining([short], moves)).toEqual({ short: 5_000 });
    const correction = move(WalletMovement.Adjustment, -1_000);
    expect(remaining([short], [...moves, correction])).toEqual({ short: 4_000 });
  });

  it('un remboursement rend l’avoir dépensé, jamais de l’argent retirable', () => {
    const paid = [
      move(WalletMovement.TopUp, 5_000),
      granted('short', 5_000),
      move(WalletMovement.Payment, -8_000, { bookingId: 'b1' }),
    ];
    const refund = (amount: number, bookingId: string) => [
      ...paid,
      move(WalletMovement.Refund, amount, { bookingId }),
    ];
    expect(remaining([short], refund(8_000, 'b1'))).toEqual({ short: 5_000 });
    expect(remaining([short], refund(2_000, 'b1'))).toEqual({ short: 2_000 });
    expect(remaining([short], refund(8_000, 'b2'))).toEqual({ short: 0 });
  });

  it('un avoir expiré ne vaut plus rien', () => {
    const moves = [
      granted('short', 5_000),
      move(WalletMovement.Payment, -2_000, { bookingId: 'b1' }),
      move(WalletMovement.CreditExpired, -3_000, { sourceId: 'short' }),
    ];
    expect(remaining([short], moves)).toEqual({ short: 0 });
  });

  it('additionne les avoirs restants', () => {
    const moves = [granted('long', 10_000), granted('short', 5_000)];
    expect(creditTotal(creditStates([long, short], moves))).toBe(15_000);
  });

  it('un avoir rendu après sa date de fin repart pour sa durée d’origine', () => {
    expect(extendedExpiry(short, day(10))).toBeNull();
    expect(extendedExpiry(short, day(40))).toEqual(day(70));
    expect(extendedExpiry(grant('x', 1, 0, null), day(400))).toBeNull();
  });
});
