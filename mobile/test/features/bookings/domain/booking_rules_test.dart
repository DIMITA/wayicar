import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/domain/booking_rules.dart';
import 'package:wayicar/shared/models/app_user.dart';
import 'package:wayicar/shared/models/status_tone.dart';

import '../../../helpers/fixtures.dart';
import '../booking_fixtures.dart';

Booking booking({
  String status = 'PENDING_OWNER',
  String role = 'RENTER',
  List<Map<String, dynamic>> payments = const [],
  List<Map<String, dynamic>> changes = const [],
  String? paymentDeadline,
}) =>
    Booking.fromJson(bookingJson(
      status: status,
      role: role,
      payments: payments,
      changes: changes,
      paymentDeadline: paymentDeadline,
    ));

void main() {
  group('formatRemaining', () {
    test('hours and minutes above one hour', () {
      expect(formatRemaining(const Duration(hours: 1, minutes: 45, seconds: 30)), '1 h 45 min');
      expect(formatRemaining(const Duration(hours: 2)), '2 h 00 min');
    });

    test('minutes and seconds under one hour', () {
      expect(formatRemaining(const Duration(minutes: 12, seconds: 5)), '12 min 05 s');
      expect(formatRemaining(const Duration(minutes: 1)), '1 min 00 s');
    });

    test('seconds in the last minute', () {
      expect(formatRemaining(const Duration(seconds: 40)), '40 s');
    });

    test('days beyond 24 hours', () {
      expect(formatRemaining(const Duration(days: 2, hours: 3)), '2 j 3 h');
    });

    test('nothing left', () {
      expect(formatRemaining(Duration.zero), 'Délai dépassé');
      expect(formatRemaining(const Duration(seconds: -3)), 'Délai dépassé');
    });
  });

  group('status', () {
    test('every status has a French label and a tone', () {
      expect(BookingStatus.pendingOwner.label, 'En attente du propriétaire');
      expect(BookingStatus.pendingPayment.label, 'En attente de paiement');
      expect(BookingStatus.confirmed.label, 'Confirmée');
      expect(BookingStatus.inProgress.label, 'En cours');
      expect(BookingStatus.completed.label, 'Terminée');
      expect(BookingStatus.disputed.label, 'Litige en cours');
      expect(BookingStatus.refused.label, 'Refusée');
      expect(BookingStatus.expired.label, 'Expirée');
      expect(BookingStatus.cancelled.label, 'Annulée');
      expect(BookingStatus.confirmed.tone, StatusTone.success);
      expect(BookingStatus.pendingOwner.tone, StatusTone.warning);
      expect(BookingStatus.inProgress.tone, StatusTone.info);
      expect(BookingStatus.disputed.tone, StatusTone.danger);
      expect(BookingStatus.cancelled.tone, StatusTone.neutral);
    });

    test('the deadline that matters depends on the status', () {
      final pending = Booking.fromJson(bookingJson(responseDeadline: '2026-10-20T12:00:00.000Z'));
      expect(activeDeadline(pending), DateTime.utc(2026, 10, 20, 12));
      final toPay = booking(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T11:00:00.000Z');
      expect(activeDeadline(toPay), DateTime.utc(2026, 10, 20, 11));
      expect(activeDeadline(booking(status: 'CONFIRMED')), isNull);
    });

    test('guidance speaks to the renter and to the owner', () {
      expect(statusGuidance(booking()), contains('Vous ne payez qu’après son accord'));
      expect(statusGuidance(booking(role: 'OWNER')), contains('Répondez avant'));
      expect(statusGuidance(booking(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T11:00:00.000Z')),
          contains('Payez avant'));
      expect(statusGuidance(booking(status: 'DISPUTED')), contains('caution est gelée'));
    });

    test('refusal guidance names the reason', () {
      final refused = Booking.fromJson(bookingJson(status: 'REFUSED', refusalReason: 'DATES_NOT_SUITABLE'));
      expect(statusGuidance(refused), contains('Dates qui ne conviennent pas'));
    });
  });

  group('cancellation policy', () {
    test('tiers are phrased in days when they can be', () {
      expect(tierLabel(const CancellationTier(120, 100)), 'Jusqu’à 5 jours avant le départ : 100 % de la location remboursée');
      expect(tierLabel(const CancellationTier(24, 50)), 'Jusqu’à 1 jour avant le départ : 50 % de la location remboursée');
      expect(tierLabel(const CancellationTier(36, 50)), 'Jusqu’à 36 h avant le départ : 50 % de la location remboursée');
    });
  });

  group('status groups of « Mes réservations »', () {
    test('map to the API filter', () {
      expect(BookingStatusGroup.all.statuses, isEmpty);
      expect(BookingStatusGroup.toHandle.statuses, [BookingStatus.pendingOwner, BookingStatus.pendingPayment]);
      expect(BookingStatusGroup.closed.statuses,
          containsAll([BookingStatus.cancelled, BookingStatus.refused, BookingStatus.expired]));
      expect(BookingStatusGroup.past.statuses, [BookingStatus.completed, BookingStatus.disputed]);
    });
  });

  group('change actions', () {
    BookingChange change(String status, {String requestedBy = 'RENTER'}) =>
        BookingChange.fromJson(changeJson(status: status, requestedBy: requestedBy));

    test('the other party answers a pending request', () {
      expect(changeActionsFor(change('PENDING_APPROVAL'), BookingRole.owner), {ChangeAction.accept, ChangeAction.refuse});
      expect(changeActionsFor(change('PENDING_APPROVAL'), BookingRole.renter), isEmpty);
      expect(changeActionsFor(change('PENDING_APPROVAL', requestedBy: 'OWNER'), BookingRole.renter),
          {ChangeAction.accept, ChangeAction.refuse});
    });

    test('only the renter pays the extra amount', () {
      expect(changeActionsFor(change('PENDING_PAYMENT'), BookingRole.renter), {ChangeAction.pay});
      expect(changeActionsFor(change('PENDING_PAYMENT'), BookingRole.owner), isEmpty);
    });

    test('closed requests offer nothing', () {
      expect(changeActionsFor(change('APPLIED'), BookingRole.owner), isEmpty);
      expect(changeActionsFor(change('REFUSED'), BookingRole.renter), isEmpty);
    });

    test('the open request is the one still pending', () {
      final value = booking(status: 'CONFIRMED', changes: [
        changeJson(id: 'old', status: 'REFUSED'),
        changeJson(id: 'open', status: 'PENDING_PAYMENT'),
      ]);
      expect(openChange(value)?.id, 'open');
      expect(openChange(booking(status: 'CONFIRMED')), isNull);
    });
  });

  group('payment progress', () {
    test('nothing sent yet: the renter pays', () {
      expect(paymentPhaseOf(booking(status: 'PENDING_PAYMENT')), PaymentPhase.toPay);
    });

    test('a pending charge waits for the phone', () {
      final value = booking(status: 'PENDING_PAYMENT', payments: [paymentItemJson()]);
      expect(paymentPhaseOf(value), PaymentPhase.awaitingConfirmation);
    });

    test('the latest charge decides', () {
      final value = booking(status: 'PENDING_PAYMENT', payments: [
        paymentItemJson(id: 'p1', status: 'FAILED', createdAt: '2026-10-20T10:01:00.000Z'),
        paymentItemJson(id: 'p2', status: 'PENDING', createdAt: '2026-10-20T10:03:00.000Z'),
      ]);
      expect(paymentPhaseOf(value), PaymentPhase.awaitingConfirmation);
      final failed = booking(status: 'PENDING_PAYMENT', payments: [
        paymentItemJson(id: 'p2', status: 'FAILED', createdAt: '2026-10-20T10:03:00.000Z'),
        paymentItemJson(id: 'p1', status: 'PENDING', createdAt: '2026-10-20T10:01:00.000Z'),
      ]);
      expect(paymentPhaseOf(failed), PaymentPhase.failed);
      expect(latestCharge(failed)?.id, 'p2');
    });

    test('a paid booking is confirmed, a closed one is over', () {
      expect(paymentPhaseOf(booking(status: 'CONFIRMED')), PaymentPhase.confirmed);
      expect(paymentPhaseOf(booking(status: 'IN_PROGRESS')), PaymentPhase.confirmed);
      expect(paymentPhaseOf(booking(status: 'EXPIRED')), PaymentPhase.closed);
      expect(paymentPhaseOf(booking(status: 'CANCELLED')), PaymentPhase.closed);
    });

    test('a pending owner decision is not payable yet', () {
      expect(paymentPhaseOf(booking()), PaymentPhase.notExpected);
    });

    test('a change follows its own charges', () {
      final value = booking(status: 'CONFIRMED', changes: [
        changeJson(status: 'PENDING_PAYMENT'),
      ], payments: [
        paymentItemJson(id: 'p1', status: 'SUCCEEDED'),
        paymentItemJson(id: 'p2', status: 'PENDING', changeId: 'c1', amount: 35000),
      ]);
      expect(paymentPhaseOf(value, changeId: 'c1'), PaymentPhase.awaitingConfirmation);
      final applied = booking(status: 'CONFIRMED', changes: [changeJson(status: 'APPLIED')]);
      expect(paymentPhaseOf(applied, changeId: 'c1'), PaymentPhase.confirmed);
      final expired = booking(status: 'CONFIRMED', changes: [changeJson(status: 'EXPIRED')]);
      expect(paymentPhaseOf(expired, changeId: 'c1'), PaymentPhase.closed);
    });

    test('amount and deadline of what is paid', () {
      final value = booking(
        status: 'CONFIRMED',
        changes: [changeJson(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T11:30:00.000Z')],
      );
      expect(amountToPay(value), 170000);
      expect(amountToPay(value, changeId: 'c1'), 35000);
      expect(paymentDeadlineOf(value, changeId: 'c1'), DateTime.utc(2026, 10, 20, 11, 30));
    });
  });

  group('handover', () {
    Handover state({String proposedBy = 'OWNER', List<String> confirmedBy = const ['OWNER']}) =>
        Handover.fromJson(handoverJson(proposedBy: proposedBy, confirmedBy: confirmedBy));

    test('nothing entered yet', () {
      expect(handoverProgressFor(null, BookingRole.renter), HandoverProgress.toEnter);
    });

    test('the other party proposed: confirm or correct', () {
      expect(handoverProgressFor(state(), BookingRole.renter), HandoverProgress.toConfirm);
    });

    test('I proposed: wait for the other party', () {
      expect(handoverProgressFor(state(), BookingRole.owner), HandoverProgress.waitingOther);
    });

    test('both confirmed', () {
      expect(handoverProgressFor(state(confirmedBy: ['OWNER', 'RENTER']), BookingRole.owner), HandoverProgress.done);
    });

    test('readings are checked like the API', () {
      expect(validateMileage(''), 'Saisissez le kilométrage.');
      expect(validateMileage('12a'), 'Le kilométrage doit être un nombre entier.');
      expect(validateMileage('2000001'), 'Le kilométrage ne peut pas dépasser 2 000 000 km.');
      expect(validateMileage('85000'), isNull);
    });
  });

  group('booking prerequisites', () {
    test('a complete verified profile can book', () {
      final user = sampleUser(kycStatus: 'VERIFIED');
      expect(missingProfileFields(user), isEmpty);
      expect(bookingBlocker(user), isNull);
    });

    test('identity must be verified first', () {
      expect(bookingBlocker(sampleUser()), BookingBlocker.identity);
    });

    test('a missing field blocks the request', () {
      final user = AppUser.fromJson({...userJson(kycStatus: 'VERIFIED'), 'address': null, 'birthDate': null});
      expect(missingProfileFields(user), ['birthDate', 'address']);
      expect(bookingBlocker(user), BookingBlocker.profile);
      expect(profileFieldLabels(['birthDate', 'address', 'emailVerified']),
          'date de naissance, adresse, e-mail vérifié');
    });

    test('an unverified e-mail is missing', () {
      expect(missingProfileFields(sampleUser(kycStatus: 'VERIFIED', emailVerified: false)), ['emailVerified']);
    });
  });
}
