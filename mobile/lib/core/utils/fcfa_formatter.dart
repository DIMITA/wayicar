/// Narrow no-break space (U+202F): French thousands separator.
const _groupSeparator = ' ';

/// No-break space (U+00A0) between the amount and the currency.
const _currencySeparator = ' ';

/// Formats an XOF amount stored as an integer: 35000 → « 35 000 FCFA ».
String formatFcfa(int amount) {
  final sign = amount < 0 ? '-' : '';
  return '$sign${_groupThousands(amount.abs())}${_currencySeparator}FCFA';
}

String _groupThousands(int value) {
  final digits = value.toString();
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    final remaining = digits.length - i;
    if (i > 0 && remaining % 3 == 0) buffer.write(_groupSeparator);
    buffer.write(digits[i]);
  }
  return buffer.toString();
}
