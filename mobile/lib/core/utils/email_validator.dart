final _emailPattern = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

String normalizeEmail(String input) => input.trim().toLowerCase();

/// Form-field validator: null when valid, a French message otherwise.
String? validateEmail(String input) {
  final value = input.trim();
  if (value.isEmpty) return 'Saisissez votre adresse e-mail.';
  if (!_emailPattern.hasMatch(value)) return 'Cette adresse e-mail n’est pas valide.';
  return null;
}
