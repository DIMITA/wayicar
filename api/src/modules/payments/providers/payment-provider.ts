import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../../common/errors/domain-error';
import type { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import type { Payer } from '../domain/payer';

export enum ProviderOperation {
  Charge = 'CHARGE',
  Refund = 'REFUND',
  Payout = 'PAYOUT',
}

export interface ProviderResult {
  providerReference: string;
  /** Indicatif : l'état ne change qu'après vérification par `fetch`. */
  status: ProviderStatus;
}

export interface ProviderChargeResult {
  /** null : le paiement s'ouvre dans l'application (SDK), sa référence arrive ensuite. */
  providerReference: string | null;
  status: ProviderStatus;
  /** Page de paiement du prestataire, si le moyen de paiement en exige une. */
  checkoutUrl?: string | null;
}

/** Réglages publics du SDK de paiement de l'application ; jamais un secret. */
export interface ProviderCheckout {
  publicKey: string;
  sandbox: boolean;
}

export interface ProviderCharge {
  /** Identifiant Wayicar de la transaction : clé d'idempotence chez le prestataire. */
  transactionId: string;
  amount: number;
  currency: 'XOF';
  payer: Payer;
  description: string;
  /** Échéance de la réservation : la session ne doit pas lui survivre. */
  expiresAt: Date;
}

export interface ProviderRefund {
  refundPartId: string;
  chargeReference: string;
  amount: number;
  currency: 'XOF';
}

export interface ProviderPayout {
  payoutId: string;
  amount: number;
  currency: 'XOF';
  recipient: Payer;
}

/** Notification authentifiée : elle désigne une opération, jamais son résultat. */
export interface WebhookNotice {
  eventId: string;
  operation: ProviderOperation;
  providerReference: string;
  /** Notre identifiant d'encaissement, si le prestataire le renvoie. */
  chargeId?: string;
}

export type WebhookHeaders = Record<string, string | string[] | undefined>;

/**
 * Prestataire de paiement (MFC-06 §9 « architecture compatible avec plusieurs prestataires »). Aucune donnée de carte ne transite par Wayicar
 * (RG-PAY-06). Un état ne change jamais sur la foi d'un webhook : `fetch` fait foi (RG-PAY-01).
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  abstract createCharge(charge: ProviderCharge): Promise<ProviderChargeResult>;
  /** Non null : l'application paie avec le SDK du prestataire. */
  checkout(): ProviderCheckout | null {
    return null;
  }
  /** Au mieux : un encaissement tardif reste possible et sera remboursé. */
  abstract cancelCharge(providerReference: string): Promise<void>;
  abstract createRefund(refund: ProviderRefund): Promise<ProviderResult>;
  abstract createPayout(payout: ProviderPayout): Promise<ProviderResult>;
  abstract fetch(
    operation: ProviderOperation,
    providerReference: string,
  ): Promise<ObservedTransaction>;
  /** Vérifie la signature sur le corps brut ; lève WEBHOOK_SIGNATURE_INVALID sinon. */
  abstract parseWebhook(rawBody: Buffer, headers: WebhookHeaders): WebhookNotice;
}

export const webhookSignatureInvalid = () =>
  new DomainError(
    'WEBHOOK_SIGNATURE_INVALID',
    'Signature de notification invalide.',
    HttpStatus.UNAUTHORIZED,
  );

export const providerUnavailable = () =>
  new DomainError(
    'PROVIDER_UNAVAILABLE',
    'Le service de paiement ne répond pas. Réessayez dans un instant.',
    HttpStatus.SERVICE_UNAVAILABLE,
  );

export const providerReferenceUnknown = () =>
  new DomainError(
    'PROVIDER_REFERENCE_UNKNOWN',
    'Opération inconnue du prestataire de paiement.',
    HttpStatus.NOT_FOUND,
  );
