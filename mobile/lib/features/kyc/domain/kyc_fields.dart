import 'kyc_document.dart';

/// Multipart field names of POST /me/kyc/documents/*. Forms, drafts and
/// uploads share the same `Map<String, String>` so a draft is sent as is.
abstract final class KycFields {
  static const kind = 'kind';
  static const documentNumber = 'documentNumber';
  static const issuingCountry = 'issuingCountry';
  static const nationality = 'nationality';
  static const firstName = 'firstName';
  static const lastName = 'lastName';
  static const birthDate = 'birthDate';
  static const issueDate = 'issueDate';
  static const expiryDate = 'expiryDate';
  static const issuingAuthority = 'issuingAuthority';
  static const categories = 'categories';
  static const restrictions = 'restrictions';
}

/// Server default of the accepted licence categories, until
/// `GET /kyc/requirements` answers. The API stays the judge: this only
/// spares a 3G round trip.
const defaultLicenceCategories = {'B'};

const _documentNumberMessage = 'Le numéro du document doit contenir de 3 à 30 lettres ou chiffres.';
const _expiredMessage = 'Ce document est expiré. Envoyez un document en cours de validité.';
const _datesMessage =
    'Les dates du document sont incohérentes. Vérifiez les dates de délivrance et d’expiration.';
const _appealMessage = 'Expliquez votre recours en 10 à 1 000 caractères.';

final _documentNumber = RegExp(r'^[A-Z0-9][A-Z0-9 -]{2,29}$');
final _country = RegExp(r'^[A-Z]{2}$');

/// Trims every value, upper-cases the document number, drops empty values.
Map<String, String> normalizeFields(Map<String, String> fields) => {
      for (final MapEntry(:key, :value) in fields.entries)
        if (value.trim().isNotEmpty)
          key: key == KycFields.documentNumber ? value.trim().toUpperCase() : value.trim(),
    };

/// Field name → French message. Empty when the identity form can be sent.
Map<String, String> validateIdentityFields(Map<String, String> fields, {required DateTime today}) {
  final errors = _validatePerson(fields, today: today, issueDateRequired: false);
  if (IdentityDocumentKind.fromApi(fields[KycFields.kind]) == null) {
    errors[KycFields.kind] = 'Choisissez le type de pièce.';
  }
  final birthDate = parseApiDate(fields[KycFields.birthDate]);
  if (birthDate == null || birthDate.isAfter(today)) {
    errors[KycFields.birthDate] = 'Indiquez votre date de naissance.';
  }
  _maxLength(errors, fields, KycFields.issuingAuthority, 150);
  return errors;
}

Map<String, String> validateLicenceFields(
  Map<String, String> fields, {
  required DateTime today,
  Set<String> acceptedCategories = defaultLicenceCategories,
}) {
  final errors = _validatePerson(fields, today: today, issueDateRequired: true);
  final categories = parseCategories(fields[KycFields.categories] ?? '');
  if (categories.isEmpty) {
    errors[KycFields.categories] = 'Indiquez au moins une catégorie de permis.';
  } else if (acceptedCategories.isNotEmpty && categories.intersection(acceptedCategories).isEmpty) {
    errors[KycFields.categories] = licenceCategoryRule(acceptedCategories);
  }
  _maxLength(errors, fields, KycFields.restrictions, 255);
  return errors;
}

/// Null when the appeal can be sent.
String? validateAppealMessage(String message) {
  final length = message.trim().length;
  return length < 10 || length > 1000 ? _appealMessage : null;
}

Set<String> parseCategories(String value) => value
    .split(',')
    .map((category) => category.trim().toUpperCase())
    .where((category) => category.isNotEmpty)
    .toSet();

String joinCategories(Set<String> categories) => (categories.toList()..sort()).join(',');

Map<String, String> _validatePerson(
  Map<String, String> fields, {
  required DateTime today,
  required bool issueDateRequired,
}) {
  final errors = <String, String>{};
  final number = (fields[KycFields.documentNumber] ?? '').trim().toUpperCase();
  if (!_documentNumber.hasMatch(number)) errors[KycFields.documentNumber] = _documentNumberMessage;
  if (!_country.hasMatch(fields[KycFields.issuingCountry] ?? '')) {
    errors[KycFields.issuingCountry] = 'Choisissez le pays qui a délivré le document.';
  }
  _requireName(errors, fields, KycFields.firstName, 'Saisissez le prénom tel qu’imprimé sur le document.');
  _requireName(errors, fields, KycFields.lastName, 'Saisissez le nom tel qu’imprimé sur le document.');
  _validateDates(errors, fields, today: today, issueDateRequired: issueDateRequired);
  return errors;
}

void _requireName(Map<String, String> errors, Map<String, String> fields, String key, String message) {
  final value = (fields[key] ?? '').trim();
  if (value.isEmpty) {
    errors[key] = message;
  } else {
    _maxLength(errors, fields, key, 100);
  }
}

void _validateDates(
  Map<String, String> errors,
  Map<String, String> fields, {
  required DateTime today,
  required bool issueDateRequired,
}) {
  final expiry = parseApiDate(fields[KycFields.expiryDate]);
  final issue = parseApiDate(fields[KycFields.issueDate]);
  if (expiry == null) {
    errors[KycFields.expiryDate] = 'Indiquez la date d’expiration.';
  } else if (expiry.isBefore(today)) {
    errors[KycFields.expiryDate] = _expiredMessage;
  }
  if (issue == null) {
    if (issueDateRequired) errors[KycFields.issueDate] = 'Indiquez la date de délivrance.';
  } else if (issue.isAfter(today) || (expiry != null && !issue.isBefore(expiry))) {
    errors[KycFields.issueDate] = _datesMessage;
  }
}

void _maxLength(Map<String, String> errors, Map<String, String> fields, String key, int max) {
  if ((fields[key] ?? '').trim().length > max) errors[key] = '$max caractères maximum.';
}

/// « Votre permis doit comporter la catégorie B pour louer une voiture. »
String licenceCategoryRule(Set<String> accepted) {
  final sorted = accepted.toList()..sort();
  if (sorted.length == 1) return 'Votre permis doit comporter la catégorie ${sorted.single} pour louer une voiture.';
  final list = '${sorted.sublist(0, sorted.length - 1).join(', ')} ou ${sorted.last}';
  return 'Votre permis doit comporter l’une des catégories $list pour louer une voiture.';
}
