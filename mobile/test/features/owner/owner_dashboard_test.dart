import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/owner/domain/owner_dashboard.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/shared/models/status_tone.dart';

import '../bookings/booking_fixtures.dart';
import '../vehicles/vehicle_fixtures.dart';

BookingSummary _booking({
  String id = 'b1',
  String status = 'COMPLETED',
  String startAt = '2026-10-10T08:00:00.000Z',
  String endAt = '2026-10-12T17:00:00.000Z',
  int payout = 63000,
  String vehicleId = 'v1',
  String? deadlineAt,
}) {
  final json = bookingSummaryJson(id: id, status: status, role: 'OWNER');
  return BookingSummary.fromJson({
    ...json,
    'vehicle': {...json['vehicle'] as Map<String, dynamic>, 'id': vehicleId},
    'startAt': startAt,
    'endAt': endAt,
    'ownerPayoutAmount': payout,
    'deadlineAt': deadlineAt,
  });
}

void main() {
  final now = DateTime.utc(2026, 10, 24, 8);

  group('revenus par mois', () {
    test('six mois, le mois en cours en dernier', () {
      final months = monthlyRevenue(const [], now);
      expect([for (final month in months) month.month.month], [5, 6, 7, 8, 9, 10]);
      expect(months.every((month) => month.amount == 0), isTrue);
    });

    test('seules les locations terminées comptent, au mois de leur fin', () {
      final months = monthlyRevenue([
        _booking(),
        _booking(startAt: '2026-09-29T08:00:00.000Z', endAt: '2026-10-02T08:00:00.000Z', payout: 1000),
        _booking(startAt: '2026-09-10T08:00:00.000Z', endAt: '2026-09-12T08:00:00.000Z', payout: 500),
        _booking(status: 'CONFIRMED', payout: 9999),
        _booking(status: 'CANCELLED', payout: 9999),
      ], now);
      expect(months.last.amount, 64000);
      expect(months[4].amount, 500);
    });

    test('le mois est celui du véhicule, pas de l’UTC', () {
      final months = monthlyRevenue([_booking(endAt: '2026-09-30T23:30:00.000Z')], now);
      expect(months.last.amount, 63000);
    });

    test('évolution, sans base de comparaison aucune', () {
      expect(revenueTrend(118, 100), 18);
      expect(revenueTrend(50, 100), -50);
      expect(revenueTrend(100, 0), isNull);
    });

    test('élision devant avril, août et octobre', () {
      expect(revenueTitle(DateTime(2026, 10)), 'Revenus d’octobre');
      expect(revenueTitle(DateTime(2026, 9)), 'Revenus de septembre');
    });
  });

  test('les demandes à traiter, la plus urgente d’abord, sans les expirées', () {
    final requests = pendingRequests([
      _booking(id: 'late', status: 'PENDING_OWNER', deadlineAt: '2026-10-24T12:00:00.000Z'),
      _booking(id: 'soon', status: 'PENDING_OWNER', deadlineAt: '2026-10-24T09:00:00.000Z'),
      _booking(id: 'over', status: 'PENDING_OWNER', deadlineAt: '2026-10-24T07:00:00.000Z'),
      _booking(id: 'done'),
    ], now);
    expect([for (final request in requests) request.id], ['soon', 'late']);
  });

  group('situation d’un véhicule', () {
    final published = VehicleSummary.fromJson(summaryJson(status: 'PUBLISHED'));

    test('loué : la date du retour', () {
      final situation = vehicleSituation(published, [
        _booking(status: 'IN_PROGRESS', endAt: '2026-10-27T17:00:00.000Z', vehicleId: published.id),
      ]);
      expect(situation.label, 'Louée');
      expect(situation.detail, 'Retour prévu le 27 oct. à 18:00');
      expect(situation.tone, StatusTone.info);
    });

    test('libre : son prix', () {
      final situation = vehicleSituation(published, const []);
      expect(situation.label, 'Disponible');
      expect(situation.detail, '${formatFcfa(published.dailyPrice!)} / jour');
    });

    test('hors ligne : le statut de l’annonce', () {
      expect(vehicleSituation(VehicleSummary.fromJson(summaryJson(status: 'DRAFT')), const []).label, 'Brouillon');
    });
  });
}
