import type { ObservedTransaction } from '../domain/charge-status';
import type { Payer } from '../domain/payer';
import type { ProviderOperation } from './payment-provider';

export interface ManualTransferOrder {
  /** Part de remboursement ou versement : une seule demande par opération. */
  id: string;
  operation: ProviderOperation.Refund | ProviderOperation.Payout;
  amount: number;
  /** Versement : compte du propriétaire. */
  recipient?: Payer;
  /** Remboursement : encaissement à rembourser, qui porte le numéro du payeur chez KKiaPay. */
  chargeReference?: string;
}

/** Opérations qu'un prestataire ne sait pas faire par API : exécutées puis confirmées par le staff. */
export abstract class ManualTransferDesk {
  /** Idempotent ; renvoie la référence à suivre. */
  abstract open(order: ManualTransferOrder): Promise<string>;
  abstract observe(reference: string): Promise<ObservedTransaction>;
}

export const MANUAL_PREFIX = 'MT-';
export const isManualReference = (reference: string) => reference.startsWith(MANUAL_PREFIX);
