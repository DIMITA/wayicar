import 'email_validator.dart';
import 'phone_number_validator.dart';

// The launch city is Cotonou: Benin is the default country.
const defaultCountry = UemoaCountry.bj;

/// Login/reset identifier: a lower-cased email, or a phone in E.164 when it
/// parses as a UEMOA mobile. Anything else is sent as typed: the server decides.
String normalizeIdentifier(String raw, {UemoaCountry country = defaultCountry}) {
  final value = raw.trim();
  if (value.contains('@')) return normalizeEmail(value);
  return const PhoneNumberValidator().normalize(value, country: country) ?? value;
}

String? validateIdentifier(String raw) =>
    raw.trim().isEmpty ? 'Saisissez votre téléphone ou votre adresse e-mail.' : null;
