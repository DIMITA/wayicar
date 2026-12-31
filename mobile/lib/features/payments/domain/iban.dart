final _iban = RegExp(r'^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$');

/// Without spaces, in capitals; null when badly formed or when its check key
/// (ISO 7064, mod 97) is wrong. The API applies the same rule.
String? normalizeIban(String raw) {
  final iban = raw.replaceAll(RegExp(r'[\s-]'), '').toUpperCase();
  return _iban.hasMatch(iban) && _hasValidKey(iban) ? iban : null;
}

bool _hasValidKey(String iban) {
  final digits = '${iban.substring(4)}${iban.substring(0, 4)}'.split('').map((char) => int.parse(char, radix: 36)).join();
  return digits.split('').fold(0, (rest, digit) => (rest * 10 + int.parse(digit)) % 97) == 1;
}

/// « BJ66 •••• 6379 »
String maskIban(String iban) => '${iban.substring(0, 4)} •••• ${iban.substring(iban.length - 4)}';
