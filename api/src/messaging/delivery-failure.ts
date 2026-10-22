export enum FailureKind {
  /** Panne réseau ou fournisseur : relancer. */
  Transient = 'TRANSIENT',
  /** Quota du fournisseur dépassé : relancer plus tard. */
  Quota = 'QUOTA',
  /** Adresse invalide, jeton push expiré : inutile de relancer. */
  Permanent = 'PERMANENT',
}

/** Échec d'envoi qualifié par un transport (SMS, e-mail, push). */
export class DeliveryFailure extends Error {
  constructor(
    readonly code: string,
    readonly kind: FailureKind,
    message: string,
  ) {
    super(message);
  }
}
