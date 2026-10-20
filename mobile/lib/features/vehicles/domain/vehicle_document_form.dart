import '../../kyc/domain/kyc_document.dart' show parseApiDate;
import 'vehicle_codes.dart';

/// Multipart fields of POST /me/vehicles/:id/documents.
abstract final class DocumentFields {
  static const documentNumber = 'documentNumber';
  static const holderName = 'holderName';
  static const issueDate = 'issueDate';
  static const expiryDate = 'expiryDate';
  static const issuingAuthority = 'issuingAuthority';
}

const _expiredMessage = 'Ce document est expiré. Envoyez un document en cours de validité.';
const _datesMessage =
    'Les dates du document sont incohérentes. Vérifiez les dates de délivrance et d’expiration.';

/// Trims every value, upper-cases the number, drops empty values.
Map<String, String> normalizeDocumentFields(Map<String, String> fields) => {
      for (final MapEntry(:key, :value) in fields.entries)
        if (value.trim().isNotEmpty)
          key: key == DocumentFields.documentNumber ? value.trim().toUpperCase() : value.trim(),
    };

/// Field name → French message. Empty when the document can be sent.
Map<String, String> validateDocumentFields(
  VehicleDocumentType type,
  Map<String, String> fields, {
  required bool requiresExpiry,
  required DateTime today,
}) {
  final values = normalizeDocumentFields(fields);
  final errors = <String, String>{};
  final holder = values[DocumentFields.holderName] ?? '';
  if (type.needsHolder && holder.length < 2) {
    errors[DocumentFields.holderName] = 'Indiquez le nom du titulaire inscrit sur la carte grise.';
  } else if (holder.length > 150) {
    errors[DocumentFields.holderName] = '150 caractères maximum.';
  }
  if ((values[DocumentFields.documentNumber] ?? '').length > 60) {
    errors[DocumentFields.documentNumber] = '60 caractères maximum.';
  }
  if ((values[DocumentFields.issuingAuthority] ?? '').length > 150) {
    errors[DocumentFields.issuingAuthority] = '150 caractères maximum.';
  }
  final expiry = parseApiDate(values[DocumentFields.expiryDate]);
  final issue = parseApiDate(values[DocumentFields.issueDate]);
  if (expiry == null) {
    if (requiresExpiry) errors[DocumentFields.expiryDate] = 'Indiquez la date d’expiration de ce document.';
  } else if (expiry.isBefore(today)) {
    errors[DocumentFields.expiryDate] = _expiredMessage;
  }
  if (issue != null && (issue.isAfter(today) || (expiry != null && !issue.isBefore(expiry)))) {
    errors[DocumentFields.issueDate] = _datesMessage;
  }
  return errors;
}
