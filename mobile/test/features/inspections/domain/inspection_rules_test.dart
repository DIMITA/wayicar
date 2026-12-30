import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/domain/inspection_rules.dart';

import '../inspection_fixtures.dart';

void main() {
  group('frais du retour (écran 26)', () {
    test('kilomètres au-delà du forfait', () {
      const line = ClaimLine(kind: ClaimLine.extraMileage, amount: 24000, quantity: 160, unitAmount: 150, drivenKm: 910);
      expect(claimLineLabel(line, const []), '160\u00a0km × ${formatFcfa(150)}');
    });

    test('carburant manquant, en fraction de réservoir', () {
      expect(claimLineLabel(const ClaimLine(kind: ClaimLine.fuel, amount: 12000, quantity: 2), const []),
          'Carburant manquant (½ réservoir)');
      expect(claimLineLabel(const ClaimLine(kind: ClaimLine.fuel, amount: 6000, quantity: 1), const []),
          'Carburant manquant (¼ réservoir)');
      expect(claimLineLabel(const ClaimLine(kind: ClaimLine.fuel, amount: 24000, quantity: 4), const []),
          'Carburant manquant (réservoir entier)');
    });

    test('retard, en heures entamées', () {
      const line = ClaimLine(kind: ClaimLine.lateReturn, amount: 10500, quantity: 3, unitAmount: 3500, lateMinutes: 130);
      expect(claimLineLabel(line, const []), 'Retard de 2 h 10 (3 h × ${formatFcfa(3500)})');
    });

    test('dommage chiffré par le propriétaire', () {
      final damage = InspectionDamage.fromJson(damageJson(id: 'd1', type: 'SCRATCH_DENT', zone: 'REAR'));
      expect(claimLineLabel(const ClaimLine(kind: ClaimLine.damage, amount: 45000, damageId: 'd1'), [damage]),
          'Rayure ou choc · Arrière');
    });
  });

  group('comparatif départ / retour (écrans 18 et 26)', () {
    test('kilométrage dans le forfait', () {
      final report = InspectionReport.fromJson(reportJson());
      expect(mileageSummary(report), '580\u00a0km parcourus');
      expect(mileageSummary(report, includedKm: 750), '580\u00a0km parcourus sur 750\u00a0km inclus');
    });

    test('kilométrage au-delà du forfait', () {
      final report = InspectionReport.fromJson(reportJson(withFees: true));
      expect(mileageSummary(report), '910\u00a0km parcourus, dont 160\u00a0km au-delà du forfait');
      expect(mileageSummary(report, includedKm: 750), '910\u00a0km parcourus, dont 160\u00a0km au-delà des 750 inclus');
      expect(isDamageClaim(report), isFalse);
    });

    test('carburant rendu plus bas', () {
      expect(fuelSummary(InspectionReport.fromJson(reportJson(withFees: true))), 'Réservoir rendu à moitié');
      expect(fuelSummary(InspectionReport.fromJson(reportJson())), isNull);
    });

    test('niveau de carburant affiché comme sur l’écran 18', () {
      expect(fuelLabel('FULL'), 'Plein');
      expect(fuelLabel('HALF'), '½');
      expect(fuelLabel(null), '—');
    });
  });

  group('progression d’un état des lieux', () {
    test('à compléter tant qu’il manque des éléments', () {
      final inspection = Inspection.fromJson(inspectionJson(missing: ['PHOTO_INTERIOR', 'MILEAGE']));
      expect(progressOf(inspection), InspectionProgress.toComplete);
      expect(missingSummary(inspection.missing),
          'Il manque : photo Intérieur, kilométrage.');
    });

    test('à valider, en attente de l’autre partie, validé', () {
      expect(progressOf(Inspection.fromJson(inspectionJson(canSign: true))), InspectionProgress.toSign);
      expect(
        progressOf(Inspection.fromJson(inspectionJson(status: 'PENDING_SIGNATURES', signedByMe: true))),
        InspectionProgress.waitingOther,
      );
      expect(progressOf(Inspection.fromJson(inspectionJson(status: 'ARCHIVED'))), InspectionProgress.validated);
    });

    test('bouton principal selon le moment et le rôle (écran 17)', () {
      expect(signLabel(InspectionPhase.checkIn, BookingRole.renter), 'Valider et prendre le véhicule');
      expect(signLabel(InspectionPhase.checkIn, BookingRole.owner), 'Valider et remettre le véhicule');
      expect(signLabel(InspectionPhase.checkOut, BookingRole.renter), 'Valider et rendre le véhicule');
      expect(signLabel(InspectionPhase.checkOut, BookingRole.owner), 'Valider le retour du véhicule');
    });

    test('l’autre partie a validé', () {
      final inspection = Inspection.fromJson(inspectionJson(status: 'PENDING_SIGNATURES', signedBy: ['OWNER']));
      expect(counterpartSigned(inspection, BookingRole.renter), isTrue);
      expect(counterpartSigned(inspection, BookingRole.owner), isFalse);
    });
  });

  test('accessoires en français', () {
    expect(accessoryLabel('KEYS'), 'Clés');
    expect(accessoryLabel('REGISTRATION'), 'Carte grise');
    expect(accessoryLabel('UNKNOWN_CODE'), 'UNKNOWN_CODE');
  });
}
