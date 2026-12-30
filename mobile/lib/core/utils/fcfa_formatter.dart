/// No-break space (U+00A0) between thousands, as drawn in Figma.
const _groupSeparator = ' ';

/// No-break space (U+00A0) between the amount and the currency.
const _currencySeparator = ' ';

/// Formats an XOF amount stored as an integer: 35000 → « 35 000 FCFA ».
String formatFcfa(int amount) => _format(amount, 'FCFA');

/// Short form of the map markers (Figma « Marqueur prix »): « 35 000 F ».
String formatShortFcfa(int amount) => _format(amount, 'F');

String _format(int amount, String currency) {
  final sign = amount < 0 ? '-' : '';
  return '$sign${formatThousands(amount.abs())}$_currencySeparator$currency';
}

/// « 48 210 »
String formatThousands(int value) {
  final digits = value.toString();
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    final remaining = digits.length - i;
    if (i > 0 && remaining % 3 == 0) buffer.write(_groupSeparator);
    buffer.write(digits[i]);
  }
  return buffer.toString();
}
