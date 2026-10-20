import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_document_form.dart';

void main() {
  final today = DateTime(2026, 10, 20);

  Map<String, String> errors(VehicleDocumentType type, Map<String, String> fields, {bool expiry = false}) =>
      validateDocumentFields(type, fields, requiresExpiry: expiry, today: today);

  test('the carte grise needs the holder name', () {
    expect(errors(VehicleDocumentType.registration, const {})[DocumentFields.holderName],
        'Indiquez le nom du titulaire inscrit sur la carte grise.');
    expect(errors(VehicleDocumentType.registration, const {DocumentFields.holderName: 'Awa Koné'}), isEmpty);
  });

  test('the insurance needs a valid expiry date', () {
    expect(errors(VehicleDocumentType.insurance, const {}, expiry: true)[DocumentFields.expiryDate],
        'Indiquez la date d’expiration de ce document.');
    expect(errors(VehicleDocumentType.insurance, const {DocumentFields.expiryDate: '2026-10-19'}, expiry: true)[DocumentFields.expiryDate],
        'Ce document est expiré. Envoyez un document en cours de validité.');
    expect(errors(VehicleDocumentType.insurance, const {DocumentFields.expiryDate: '2027-10-20'}, expiry: true), isEmpty);
  });

  test('the issue date must precede the expiry and not be in the future', () {
    final result = errors(
      VehicleDocumentType.insurance,
      const {DocumentFields.issueDate: '2027-11-01', DocumentFields.expiryDate: '2027-10-20'},
      expiry: true,
    );
    expect(result[DocumentFields.issueDate], startsWith('Les dates du document sont incohérentes'));
  });

  test('normalises the values sent', () {
    expect(
      normalizeDocumentFields(const {DocumentFields.documentNumber: ' pol-123 ', DocumentFields.issuingAuthority: ' ', DocumentFields.holderName: 'Awa'}),
      {DocumentFields.documentNumber: 'POL-123', DocumentFields.holderName: 'Awa'},
    );
  });
}
