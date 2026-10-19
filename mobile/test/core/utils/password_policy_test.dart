import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/password_policy.dart';

void main() {
  const identity = PasswordIdentity(
    email: 'awa.diallo@example.com',
    phone: '+2290197123456',
    firstName: 'Awa',
    lastName: 'Diallo',
  );

  PasswordCheck check(String password, {String? confirmation}) =>
      PasswordPolicy.check(
        password: password,
        confirmation: confirmation ?? password,
        identity: identity,
      );

  test('accepts a long password distinct from identity with matching confirmation', () {
    final result = check('soleil-de-cotonou');
    expect(result.isValid, isTrue);
    expect(result.unmet, isEmpty);
  });

  test('requires at least 10 characters', () {
    final result = check('court123');
    expect(result.isMet(PasswordCriterion.minLength), isFalse);
    expect(check('0123456789').isMet(PasswordCriterion.minLength), isTrue);
  });

  test('rejects a password equal to the email, ignoring case and spaces', () {
    expect(check(' AWA.DIALLO@example.com ').isMet(PasswordCriterion.differsFromIdentity),
        isFalse);
  });

  test('rejects a password equal to the phone in any format', () {
    expect(check('+2290197123456').isMet(PasswordCriterion.differsFromIdentity), isFalse);
    expect(check('2290197123456').isMet(PasswordCriterion.differsFromIdentity), isFalse);
    expect(check('0197123456').isMet(PasswordCriterion.differsFromIdentity), isFalse);
  });

  test('rejects a password equal to the name', () {
    expect(check('awadiallo').isMet(PasswordCriterion.differsFromIdentity), isFalse);
    expect(check('Awa Diallo').isMet(PasswordCriterion.differsFromIdentity), isFalse);
    expect(check('DIALLOAWA').isMet(PasswordCriterion.differsFromIdentity), isFalse);
  });

  test('requires the confirmation to match', () {
    final result = check('soleil-de-cotonou', confirmation: 'soleil-de-cotonu');
    expect(result.isMet(PasswordCriterion.confirmationMatches), isFalse);
    expect(result.isValid, isFalse);
  });

  test('an empty confirmation is not a match', () {
    expect(check('', confirmation: '').isMet(PasswordCriterion.confirmationMatches), isFalse);
  });

  test('works without identity information', () {
    final result = PasswordPolicy.check(
      password: 'soleil-de-cotonou',
      confirmation: 'soleil-de-cotonou',
    );
    expect(result.isValid, isTrue);
  });

  test('each criterion has a French label', () {
    expect(PasswordCriterion.minLength.label, 'Au moins 10 caractères');
    expect(PasswordCriterion.differsFromIdentity.label,
        'Différent de votre e-mail, téléphone et nom');
    expect(PasswordCriterion.confirmationMatches.label, 'Confirmation identique');
  });
}
