import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { MoneySummary, summarize } from './booking-ledger';
import { changeActions, currentDeadline, UserAction } from './domain/booking-actions';
import { disputeWindowEnd } from './domain/booking-deadlines';
import { HandoverRequirement } from './domain/handover-requirements';
import { bookingPrice, BookingPrice, paymentLines } from './domain/booking-price';
import { BookingParty, BookingStatus } from './domain/booking-status';
import { BookingChange } from './entities/booking-change.entity';
import { BookingEvent } from './entities/booking-event.entity';
import { BookingPayment } from './entities/booking-payment.entity';
import { Booking, BookingDelivery } from './entities/booking.entity';

/** Adresse exacte et immatriculation communiquées au locataire une fois la réservation payée. */
const REVEALED_STATUSES = [
  BookingStatus.Confirmed,
  BookingStatus.InProgress,
  BookingStatus.Completed,
  BookingStatus.Disputed,
];

export interface Person {
  id: string;
  firstName: string;
}

export interface BookingContext {
  party: BookingParty;
  vehicle: Vehicle;
  mainPhotoUrl: string | null;
  renter: Person;
  owner: Person;
  payments: BookingPayment[];
  changes: BookingChange[];
  actions: UserAction[];
  /** Fuseau d'affichage si le pays du véhicule est inconnu (bookings.defaultTimezone). */
  defaultTimezone: string;
  checkInRequirements: HandoverRequirement[] | null;
  checkOutRequirements: HandoverRequirement[] | null;
}

export function priceOf(booking: Booking): BookingPrice {
  return bookingPrice({
    quote: { totalAmount: booking.subtotal, optionsAmount: booking.optionsAmount },
    depositAmount: booking.depositAmount,
    commissionPercent: booking.commissionPercent,
    renterServiceFeePercent: booking.renterServiceFeePercent,
  });
}

/** Part du propriétaire : réservée au propriétaire et à l'administration. */
function priceView(price: BookingPrice, party: BookingParty) {
  const renterSide = {
    currency: price.currency,
    rentalAmount: price.rentalAmount,
    optionsAmount: price.optionsAmount,
    subtotal: price.subtotal,
    serviceFeeAmount: price.serviceFeeAmount,
    depositAmount: price.depositAmount,
    totalAmount: price.totalAmount,
    lines: paymentLines(price),
  };
  if (party === BookingParty.Renter) return renterSide;
  return {
    ...renterSide,
    commissionPercent: price.commissionPercent,
    commissionAmount: price.commissionAmount,
    ownerPayoutAmount: price.ownerPayoutAmount,
  };
}

function vehicleView(
  vehicle: Vehicle,
  mainPhotoUrl: string | null,
  revealed: boolean,
  defaultTimezone: string,
) {
  return {
    id: vehicle.id,
    brand: vehicle.brand,
    model: vehicle.model,
    year: vehicle.year,
    city: vehicle.city,
    /** Fuseau IANA du véhicule : instants à afficher en heure locale du lieu de remise. */
    timezone: timezoneOf(vehicle.countryCode, defaultTimezone),
    locationLabel: vehicle.locationLabel,
    mainPhotoUrl,
    plateNumber: revealed ? vehicle.plateNumber : null,
    address: revealed ? vehicle.address : null,
    handoverStartTime: vehicle.handoverStartTime,
    handoverEndTime: vehicle.handoverEndTime,
  };
}

function deliveryStatus({ arrivedAt, receivedAt }: BookingDelivery) {
  if (receivedAt) return 'RECEIVED';
  return arrivedAt ? 'ARRIVED' : 'PLANNED';
}

/** L'adresse du locataire n'est montrée au propriétaire qu'une fois la réservation payée. */
function deliveryView(delivery: BookingDelivery | null, showAddress: boolean) {
  if (!delivery) return null;
  return {
    kind: delivery.kind,
    status: deliveryStatus(delivery),
    distanceKm: delivery.distanceKm,
    fee: delivery.fee,
    address: showAddress ? delivery.address : null,
    latitude: showAddress ? delivery.latitude : null,
    longitude: showAddress ? delivery.longitude : null,
    arrivedAt: delivery.arrivedAt,
    receivedAt: delivery.receivedAt,
  };
}

export const toPaymentView = (payment: BookingPayment) => ({
  id: payment.id,
  kind: payment.kind,
  purpose: payment.purpose,
  status: payment.status,
  amount: payment.amount,
  currency: payment.currency,
  lines: payment.lines,
  changeId: payment.changeId,
  providerReference: payment.providerReference,
  failureReason: payment.failureReason,
  createdAt: payment.createdAt,
  settledAt: payment.settledAt,
});

export function toChangeView(change: BookingChange, party: BookingParty) {
  return {
    id: change.id,
    kind: change.kind,
    status: change.status,
    requestedBy: change.requestedBy,
    startAt: change.startAt,
    endAt: change.endAt,
    options: change.options,
    previous: {
      startAt: change.previousStartAt,
      endAt: change.previousEndAt,
      options: change.previousOptions,
    },
    price: priceView(change.price, party),
    difference: change.difference,
    chargeAmount: change.chargeAmount,
    refundAmount: change.refundAmount,
    message: change.message,
    actions: changeActions({ status: change.status, requestedBy: change.requestedBy, party }),
    responseDeadline: change.responseDeadline,
    paymentDeadline: change.paymentDeadline,
    decidedAt: change.decidedAt,
    appliedAt: change.appliedAt,
    createdAt: change.createdAt,
  };
}

export function toBookingView(booking: Booking, context: BookingContext) {
  const { party } = context;
  const revealed = party !== BookingParty.Renter || REVEALED_STATUSES.includes(booking.status);
  const money: MoneySummary = summarize(context.payments);
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    role: party,
    vehicle: vehicleView(context.vehicle, context.mainPhotoUrl, revealed, context.defaultTimezone),
    renter: context.renter,
    owner: context.owner,
    startAt: booking.startAt,
    endAt: booking.endAt,
    days: booking.quote.days,
    options: booking.options,
    delivery: deliveryView(
      booking.delivery,
      party !== BookingParty.Owner || REVEALED_STATUSES.includes(booking.status),
    ),
    instantBooking: booking.instantBooking,
    renterMessage: booking.renterMessage,
    ownerMessage: booking.ownerMessage,
    trackerConsentAt: booking.trackerConsentAt,
    // Le propriétaire n’a pas à savoir quelle entreprise paie.
    companyId: party === BookingParty.Owner ? null : booking.companyId,
    price: priceView(priceOf(booking), party),
    quote: booking.quote,
    cancellation: {
      policy: booking.cancellationPolicy,
      tiers: booking.cancellationTiers,
      cancelledAt: booking.cancelledAt,
      cancelledBy: booking.cancelledBy,
      reason: booking.cancellationReason,
      outcome: booking.cancellationOutcome,
    },
    deadlines: {
      response: booking.responseDeadline,
      payment: booking.paymentDeadline,
    },
    payments: { ...money, items: context.payments.map(toPaymentView) },
    deposit: {
      amount: booking.depositAmount,
      status: booking.depositStatus,
      retainedAmount: booking.depositRetainedAmount,
    },
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    checkInRequirements: context.checkInRequirements,
    checkOutRequirements: context.checkOutRequirements,
    dispute: {
      openedAt: booking.disputeOpenedAt,
      reason: booking.disputeReason,
      resolvedAt: booking.disputeResolvedAt,
    },
    changes: context.changes.map((change) => toChangeView(change, party)),
    actions: context.actions,
    createdAt: booking.createdAt,
    acceptedAt: booking.acceptedAt,
    refusedAt: booking.refusedAt,
    refusalReason: booking.refusalReason,
    confirmedAt: booking.confirmedAt,
    expiredAt: booking.expiredAt,
    checkedInAt: booking.checkedInAt,
    checkedOutAt: booking.checkedOutAt,
    updatedAt: booking.updatedAt,
  };
}

export type BookingView = ReturnType<typeof toBookingView>;

export function toBookingSummary(
  booking: Booking,
  context: {
    party: BookingParty;
    vehicle: Vehicle;
    mainPhotoUrl: string | null;
    counterpart: Person;
    money: MoneySummary;
    disputeWindowHours: number;
    defaultTimezone: string;
  },
) {
  const deadline = currentDeadline(booking);
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    role: context.party,
    vehicle: {
      id: context.vehicle.id,
      brand: context.vehicle.brand,
      model: context.vehicle.model,
      year: context.vehicle.year,
      city: context.vehicle.city,
      timezone: timezoneOf(context.vehicle.countryCode, context.defaultTimezone),
      locationLabel: context.vehicle.locationLabel,
      mainPhotoUrl: context.mainPhotoUrl,
    },
    counterpart: context.counterpart,
    startAt: booking.startAt,
    endAt: booking.endAt,
    days: booking.quote.days,
    includedKm: booking.quote.includedKm,
    cancelledBy: booking.cancelledBy,
    currency: booking.currency,
    totalAmount: booking.totalAmount,
    ownerPayoutAmount: context.party === BookingParty.Renter ? null : booking.ownerPayoutAmount,
    paidAmount: context.money.paidAmount,
    refundedAmount: context.money.refundedAmount,
    deadlineKind: deadline?.kind ?? null,
    deadlineAt: deadline?.at ?? null,
    disputeWindowEndsAt:
      booking.status === BookingStatus.Completed && booking.checkedOutAt
        ? disputeWindowEnd(booking.checkedOutAt, context.disputeWindowHours)
        : null,
    createdAt: booking.createdAt,
  };
}

export const toEventView = (event: BookingEvent) => ({
  id: event.id,
  type: event.type,
  fromStatus: event.fromStatus,
  toStatus: event.toStatus,
  actorId: event.actorId,
  details: event.details,
  occurredAt: event.occurredAt,
});
