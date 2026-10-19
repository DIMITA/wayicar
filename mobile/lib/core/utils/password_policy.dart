/// Client-side mirror of the password rules (MFC-01D RM-02).
/// The server stays authoritative: it also rejects common passwords.
enum PasswordCriterion {
  minLength('Au moins 10 caractères'),
  differsFromIdentity('Différent de votre e-mail, téléphone et nom'),
  confirmationMatches('Confirmation identique');

  const PasswordCriterion(this.label);

  final String label;
}

class PasswordIdentity {
  const PasswordIdentity({this.email, this.phone, this.firstName, this.lastName});

  final String? email;
  final String? phone;
  final String? firstName;
  final String? lastName;
}

class PasswordCheck {
  const PasswordCheck(this._met);

  final Map<PasswordCriterion, bool> _met;

  bool isMet(PasswordCriterion criterion) => _met[criterion] ?? false;

  List<PasswordCriterion> get unmet =>
      PasswordCriterion.values.where((c) => !isMet(c)).toList();

  bool get isValid => unmet.isEmpty;
}

abstract final class PasswordPolicy {
  static const minLength = 10;

  static PasswordCheck check({
    required String password,
    required String confirmation,
    PasswordIdentity identity = const PasswordIdentity(),
  }) {
    return PasswordCheck({
      PasswordCriterion.minLength: password.length >= minLength,
      PasswordCriterion.differsFromIdentity: _differsFromIdentity(password, identity),
      PasswordCriterion.confirmationMatches:
          password.isNotEmpty && password == confirmation,
    });
  }

  static bool _differsFromIdentity(String password, PasswordIdentity identity) {
    final candidate = _comparable(password);
    if (candidate.isEmpty) return true;
    return !_forbiddenValues(identity).contains(candidate);
  }

  static Set<String> _forbiddenValues(PasswordIdentity identity) {
    final first = identity.firstName ?? '';
    final last = identity.lastName ?? '';
    final values = <String>{
      identity.email ?? '',
      first,
      last,
      '$first$last',
      '$last$first',
      ..._phoneVariants(identity.phone),
    };
    return values.map(_comparable).where((v) => v.isNotEmpty).toSet();
  }

  static Iterable<String> _phoneVariants(String? phone) {
    if (phone == null || phone.isEmpty) return const [];
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    final variants = {phone, digits};
    // National number: drop a 3-digit UEMOA country code.
    if (digits.length > 3) variants.add(digits.substring(3));
    return variants;
  }

  static String _comparable(String value) =>
      value.toLowerCase().replaceAll(RegExp(r'[\s+]'), '');
}
