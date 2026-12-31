import { WalletMovement } from './wallet';

const DAY_MS = 86_400_000;

/**
 * Avoir (MFC-06D §4, §6) : somme offerte par Wayicar, à dépenser sur la plateforme avant une date.
 * Elle fait partie du solde, mais ne se retire pas.
 */
export interface CreditGrant {
  id: string;
  amount: number;
  grantedAt: Date;
  /** null : sans date de fin. */
  validityDays: number | null;
  expiresAt: Date | null;
}

export interface CreditMove {
  type: WalletMovement;
  /** Signé, du point de vue de l'utilisateur. */
  amount: number;
  sourceId: string;
  bookingId: string | null;
}

export type CreditState<G extends CreditGrant = CreditGrant> = G & { remaining: number };

export const creditExpiry = (grantedAt: Date, validityDays: number | null): Date | null =>
  validityDays === null ? null : new Date(grantedAt.getTime() + validityDays * DAY_MS);

/** Fin de validité d'origine : une prolongation ne change pas l'ordre des dépenses passées. */
const originalEnd = ({ grantedAt, validityDays }: CreditGrant) =>
  creditExpiry(grantedAt, validityDays)?.getTime() ?? Number.MAX_SAFE_INTEGER;

/** Avoirs et argent de l'utilisateur, mis à jour mouvement par mouvement. */
class CreditReplay<G extends CreditGrant> {
  readonly states: CreditState<G>[];
  private own = 0;
  /** Part des avoirs dépensée par réservation : `réservation:avoir`. */
  private readonly spent = new Map<string, number>();

  constructor(grants: G[]) {
    this.states = [...grants]
      .sort(
        (a, b) => originalEnd(a) - originalEnd(b) || a.grantedAt.getTime() - b.grantedAt.getTime(),
      )
      .map((grant) => ({ ...grant, remaining: 0 }));
  }

  apply({ type, amount, sourceId, bookingId }: CreditMove): void {
    switch (type) {
      case WalletMovement.Credit:
      case WalletMovement.CreditExpired:
        for (const state of this.states) if (state.id === sourceId) state.remaining += amount;
        return;
      case WalletMovement.Payment:
        this.own -= this.spendCredits(-amount, bookingId);
        return;
      case WalletMovement.Refund:
        this.own += this.returnCredits(amount, bookingId);
        return;
      default:
        this.applyToOwn(amount);
    }
  }

  private applyToOwn(amount: number): void {
    this.own += amount;
    if (this.own >= 0) return;
    this.own = -this.spendCredits(-this.own, null);
  }

  /** Ce que les avoirs ne couvrent pas. */
  private spendCredits(amount: number, bookingId: string | null): number {
    return this.states.reduce((left, state) => {
      const taken = Math.min(state.remaining, left);
      state.remaining -= taken;
      this.addSpent(bookingId, state.id, taken);
      return left - taken;
    }, amount);
  }

  /** Ce qui revient à l'utilisateur une fois les avoirs rendus. */
  private returnCredits(amount: number, bookingId: string | null): number {
    return this.states.reduce((left, state) => {
      const returned = Math.min(this.spent.get(`${bookingId}:${state.id}`) ?? 0, left);
      state.remaining += returned;
      this.addSpent(bookingId, state.id, -returned);
      return left - returned;
    }, amount);
  }

  private addSpent(bookingId: string | null, creditId: string, amount: number): void {
    const key = `${bookingId}:${creditId}`;
    if (bookingId) this.spent.set(key, (this.spent.get(key) ?? 0) + amount);
  }
}

/**
 * Ce qu'il reste de chaque avoir, en rejouant les mouvements dans l'ordre. Un paiement prend
 * d'abord l'avoir qui expire le premier ; un retrait ou une correction prend d'abord l'argent de
 * l'utilisateur ; un remboursement rend d'abord les avoirs dépensés pour la même réservation.
 */
export function creditStates<G extends CreditGrant>(
  grants: G[],
  moves: CreditMove[],
): CreditState<G>[] {
  const replay = new CreditReplay(grants);
  for (const move of moves) replay.apply(move);
  return replay.states;
}

export const creditTotal = (states: CreditState[]) =>
  states.reduce((sum, state) => sum + state.remaining, 0);

/** Avoir rendu après sa fin : il repart pour sa durée d'origine. null : rien à changer. */
export function extendedExpiry(grant: CreditGrant, returnedAt: Date): Date | null {
  if (!grant.expiresAt || grant.expiresAt > returnedAt) return null;
  return creditExpiry(returnedAt, grant.validityDays);
}
