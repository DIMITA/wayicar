import 'package:phone_numbers_parser/phone_numbers_parser.dart';

/// UEMOA member states accepted for sign-up (D-010).
enum UemoaCountry {
  bj('Bénin', '+229', IsoCode.BJ, '🇧🇯'),
  bf('Burkina Faso', '+226', IsoCode.BF, '🇧🇫'),
  ci('Côte d’Ivoire', '+225', IsoCode.CI, '🇨🇮'),
  gw('Guinée-Bissau', '+245', IsoCode.GW, '🇬🇼'),
  ml('Mali', '+223', IsoCode.ML, '🇲🇱'),
  ne('Niger', '+227', IsoCode.NE, '🇳🇪'),
  sn('Sénégal', '+221', IsoCode.SN, '🇸🇳'),
  tg('Togo', '+228', IsoCode.TG, '🇹🇬');

  const UemoaCountry(this.label, this.dialCode, this.isoCode, this.flag);

  final String label;
  final String dialCode;
  final IsoCode isoCode;
  final String flag;

  static UemoaCountry? fromE164(String e164) {
    for (final country in values) {
      if (e164.startsWith(country.dialCode)) return country;
    }
    return null;
  }
}

/// Validates UEMOA mobile numbers and normalizes them to E.164.
///
/// The allowed list is a parameter, not a constant (D-010).
class PhoneNumberValidator {
  const PhoneNumberValidator({this.allowedCountries = UemoaCountry.values});

  final List<UemoaCountry> allowedCountries;

  static const emptyMessage = 'Saisissez votre numéro de téléphone.';
  static const invalidMessage = 'Ce numéro de mobile n’est pas valide.';

  /// Returns the E.164 form, or null when the number is not an allowed mobile.
  String? normalize(String input, {required UemoaCountry country}) {
    final cleaned = input.trim();
    if (cleaned.isEmpty) return null;
    final PhoneNumber parsed;
    try {
      parsed = PhoneNumber.parse(cleaned, callerCountry: country.isoCode);
    } on PhoneNumberException {
      return null;
    }
    final allowedIsoCodes = allowedCountries.map((c) => c.isoCode);
    if (!allowedIsoCodes.contains(parsed.isoCode)) return null;
    if (!parsed.isValid(type: PhoneNumberType.mobile)) return null;
    return parsed.international;
  }

  /// Form-field validator: null when valid, a French message otherwise.
  String? validate(String input, {required UemoaCountry country}) {
    if (input.trim().isEmpty) return emptyMessage;
    return normalize(input, country: country) == null ? invalidMessage : null;
  }
}

/// « +229 01 97 12 34 56 ». Returns the input unchanged when it does not parse.
String formatPhoneForDisplay(String e164) {
  try {
    final parsed = PhoneNumber.parse(e164);
    return '+${parsed.countryCode} ${parsed.formatNsn()}';
  } on PhoneNumberException {
    return e164;
  }
}

/// « 01 97 12 34 56 »: without the dial code.
String formatNationalPhone(String e164) {
  try {
    return PhoneNumber.parse(e164).formatNsn();
  } on PhoneNumberException {
    return e164;
  }
}
