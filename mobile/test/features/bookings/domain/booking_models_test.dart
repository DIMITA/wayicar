import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';

import '../booking_fixtures.dart';

void main() {
  group('Booking.fromJson', () {
    test('reads the view of a booking', () {
      final booking = Booking.fromJson(bookingJson(
        status: 'PENDING_PAYMENT',
        actions: ['PAY', 'CANCEL', 'SOMETHING_NEW'],
        paymentDeadline: '2026-10-20T11:00:00.000Z',
        payments: [paymentItemJson(status: 'FAILED', failureReason: 'Solde insuffisant')],
      ));

      expect(booking.id, bookingId);
      expect(booking.reference, 'WC-7K3M9QXA');
      expect(booking.status, BookingStatus.pendingPayment);
      expect(booking.role, BookingRole.renter);
      expect(booking.vehicle.title, 'Toyota Corolla');
      expect(booking.counterpart.firstName, 'Koffi');
      expect(booking.startAt, DateTime.utc(2026, 11, 2, 9));
      expect(booking.days, 2);
      expect(booking.price.totalAmount, 170000);
      expect(booking.price.lines.map((line) => line.kind), [PriceLineKind.rental, PriceLineKind.deposit]);
      expect(booking.cancellationPolicy.policy, 'MODERATE');
      expect(booking.cancellationPolicy.tiers.first.refundPercent, 100);
      expect(booking.deadlines.payment, DateTime.utc(2026, 10, 20, 11));
      expect(booking.actions, {BookingAction.pay, BookingAction.cancel});
      expect(booking.payments.items.single.status, PaymentStatus.failed);
      expect(booking.payments.items.single.failureReason, 'Solde insuffisant');
      expect(booking.deposit.amount, 100000);
      expect(booking.renterMessage, startsWith('Bonjour'));
    });

    test('keeps the source for the offline copy', () {
      final json = bookingJson();
      expect(Booking.fromJson(json).raw, json);
    });

    test('unknown statuses do not break the app', () {
      final booking = Booking.fromJson(bookingJson(status: 'ARCHIVED'));
      expect(booking.status, BookingStatus.unknown);
    });

    test('reads changes and handovers', () {
      final booking = Booking.fromJson(bookingJson(
        status: 'CONFIRMED',
        changes: [changeJson()],
        checkIn: handoverJson(),
      ));
      final change = booking.changes.single;
      expect(change.kind, ChangeKind.extension);
      expect(change.status, ChangeStatus.pendingApproval);
      expect(change.requestedBy, BookingRole.renter);
      expect(change.endAt, DateTime.utc(2026, 11, 5, 9));
      expect(change.previousEndAt, DateTime.utc(2026, 11, 4, 9));
      expect(change.chargeAmount, 35000);
      expect(booking.checkIn!.mileageKm, 85000);
      expect(booking.checkIn!.fuelLevelPercent, 75);
      expect(booking.checkIn!.recordedAt, DateTime.utc(2026, 11, 2, 8, 50));
      expect(booking.checkIn!.notes[BookingRole.owner], 'Rayure aile avant');
      expect(booking.checkOut, isNull);
    });

    test('the owner sees the renter as counterpart', () {
      final booking = Booking.fromJson(bookingJson(role: 'OWNER'));
      expect(booking.counterpart.firstName, 'Awa');
    });
  });

  test('BookingSummary.fromJson reads a list item', () {
    final summary = BookingSummary.fromJson(bookingSummaryJson(role: 'OWNER', ownerPayoutAmount: 52500));
    expect(summary.vehicle.title, 'Toyota Corolla');
    expect(summary.role, BookingRole.owner);
    expect(summary.counterpartName, 'Koffi');
    expect(summary.ownerPayoutAmount, 52500);
    expect(summary.raw['id'], bookingId);
  });

  test('BookingPage knows when more items exist', () {
    final page = BookingPage.fromJson(bookingPageJson([bookingSummaryJson()], total: 21));
    expect(page.items, hasLength(1));
    expect(page.hasMore, isTrue);
    expect(BookingPage.fromJson(bookingPageJson([bookingSummaryJson()])).hasMore, isFalse);
  });

  test('BookingQuote reads price, deposit and policy', () {
    final quote = BookingQuote.fromJson(bookingQuoteJson(instantBooking: true));
    expect(quote.available, isTrue);
    expect(quote.instantBooking, isTrue);
    expect(quote.days, 2);
    expect(quote.price.depositAmount, 100000);
    expect(quote.price.totalAmount, 170000);
    expect(quote.policy.tiers, hasLength(2));
    expect(quote.ownerResponseHours, 2);
    expect(quote.paymentDeadlineMinutes, 60);
  });

  test('CancellationEstimate reads the outcome', () {
    final estimate = CancellationEstimate.fromJson(estimateJson(ownerPenalty: 5000));
    expect(estimate.cancellable, isTrue);
    expect(estimate.refundPercent, 50);
    expect(estimate.refundRental, 35000);
    expect(estimate.refundDeposit, 100000);
    expect(estimate.refundTotal, 135000);
    expect(estimate.retainedTotal, 35000);
    expect(estimate.ownerPenaltyAmount, 5000);
    expect(estimate.hoursBeforeStart, 71);
  });

  test('BookingEvent reads the timeline', () {
    final event = BookingEvent.fromJson(eventJson(type: 'ACCEPT', toStatus: 'PENDING_PAYMENT'));
    expect(event.type, 'ACCEPT');
    expect(event.toStatus, BookingStatus.pendingPayment);
    expect(event.occurredAt, DateTime.utc(2026, 10, 20, 10));
  });

  group('API additions', () {
    test('a change carries the actions of the current user', () {
      final change = BookingChange.fromJson(changeJson(actions: ['WITHDRAW', 'PAY', 'SOMETHING_NEW']));
      expect(change.actions, {ChangeAction.withdraw, ChangeAction.pay});
    });

    test('the vehicle zone, Africa/Porto-Novo when missing (bookings.defaultTimezone)', () {
      expect(Booking.fromJson(bookingJson(timezone: 'Africa/Dakar')).vehicle.timezone, 'Africa/Dakar');
      expect(Booking.fromJson(bookingJson(timezone: null)).vehicle.timezone, 'Africa/Porto-Novo');
    });

    test('a list item carries its deadline and the dispute window', () {
      final summary = BookingSummary.fromJson(bookingSummaryJson(
        deadlineKind: 'PAYMENT',
        deadlineAt: '2026-10-20T11:00:00.000Z',
        disputeWindowEndsAt: '2026-11-06T09:00:00.000Z',
      ));
      expect(summary.deadlineKind, DeadlineKind.payment);
      expect(summary.deadlineAt, DateTime.utc(2026, 10, 20, 11));
      expect(summary.disputeWindowEndsAt, DateTime.utc(2026, 11, 6, 9));
    });
  });
}
