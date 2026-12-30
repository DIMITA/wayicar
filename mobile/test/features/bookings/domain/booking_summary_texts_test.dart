import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_summary_texts.dart';

import '../booking_fixtures.dart';

void main() {
  setUpAll(() => initializeDateFormatting('fr'));

  final now = DateTime.utc(2026, 10, 20, 10);
  BookingSummary summary(Map<String, dynamic> json) => BookingSummary.fromJson(json);
  List<String> texts(Map<String, dynamic> json, {DateTime? at}) =>
      [for (final fact in summaryFacts(summary(json), at ?? now)) fact.text];

  test('a request says until when each side acts', () {
    const deadline = '2026-10-20T12:00:00.000Z';
    expect(texts(bookingSummaryJson(deadlineAt: deadline)),
        ['Koffi a jusqu’à 13:00 pour répondre. Vous ne payez qu’après son accord.']);
    expect(texts(bookingSummaryJson(role: 'OWNER', counterpart: 'Awa', deadlineAt: deadline)),
        ['Répondez à Awa avant 13:00, sinon la demande expire.']);
    expect(texts(bookingSummaryJson(status: 'PENDING_PAYMENT', deadlineAt: deadline)),
        ['À payer avant 13:00 pour confirmer.']);
  });

  test('the owner reads the expected income, except on a lost booking', () {
    expect(texts(bookingSummaryJson(role: 'OWNER', status: 'CONFIRMED', ownerPayoutAmount: 52500)),
        contains('Revenu prévu ${formatFcfa(52500)}'));
    expect(texts(bookingSummaryJson(role: 'OWNER', status: 'EXPIRED', ownerPayoutAmount: 52500)), hasLength(1));
  });

  test('a rental in progress counts its days and its kilometres', () {
    final json = bookingSummaryJson(status: 'IN_PROGRESS');
    expect(texts(json, at: DateTime.utc(2026, 11, 2, 12)), ['Jour 1 sur 2 · 500 km inclus']);
    expect(texts(json, at: DateTime.utc(2026, 11, 3, 12)), ['Jour 2 sur 2 · 500 km inclus']);
    expect(texts(json, at: DateTime.utc(2026, 11, 5)), ['Retour attendu · 500 km inclus']);
    expect(texts(bookingSummaryJson(status: 'IN_PROGRESS', includedKm: null), at: DateTime.utc(2026, 11, 2, 12)),
        ['Jour 1 sur 2 · kilométrage illimité']);
  });

  test('after the return: how long a problem can still be reported', () {
    expect(texts(bookingSummaryJson(status: 'COMPLETED', disputeWindowEndsAt: '2026-10-21T10:00:00.000Z')),
        ['Un problème ? Signalez-le sous 1 j 0 h.']);
    expect(texts(bookingSummaryJson(status: 'COMPLETED', disputeWindowEndsAt: '2026-10-20T09:00:00.000Z')),
        ['Location terminée']);
  });

  test('a cancellation names its author and the refund', () {
    String line({String? by, String role = 'RENTER', int paid = 0, int refunded = 0}) => texts(bookingSummaryJson(
          status: 'CANCELLED',
          role: role,
          cancelledBy: by,
          paidAmount: paid,
          refundedAmount: refunded,
        )).first;
    expect(line(by: 'OWNER', paid: 1000, refunded: 1000), 'Annulée par le propriétaire · remboursée');
    expect(line(by: 'RENTER', paid: 1000, refunded: 500), 'Annulée par vous · ${formatFcfa(500)} remboursés');
    expect(line(by: 'RENTER', role: 'OWNER'), 'Annulée par le locataire');
    expect(line(), 'Réservation annulée');
  });

  test('the period follows the status', () {
    expect(summaryPeriod(summary(bookingSummaryJson())), '2 nov. 10:00 → 4 nov. 10:00');
    expect(summaryPeriod(summary(bookingSummaryJson(status: 'IN_PROGRESS'))), 'Retour mercredi 4 nov. à 10:00');
    expect(summaryPeriod(summary(bookingSummaryJson(status: 'COMPLETED'))), '2 → 4 nov. · Koffi');
    expect(summaryPeriod(summary(bookingSummaryJson(status: 'CANCELLED'))), 'Prévue du 2 au 4 nov. · Koffi');
  });
}
