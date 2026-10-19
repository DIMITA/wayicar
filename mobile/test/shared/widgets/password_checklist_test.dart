import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/password_policy.dart';
import 'package:wayicar/shared/widgets/password_checklist.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('lists every criterion and marks the ones met', (tester) async {
    final check = PasswordPolicy.check(password: 'Baobab-2026!', confirmation: 'autre');
    await pumpWidgetInApp(tester, PasswordChecklist(check: check));

    for (final criterion in PasswordCriterion.values) {
      expect(find.text(criterion.label), findsOneWidget);
    }
    expect(find.byKey(const ValueKey('minLength-met')), findsOneWidget);
    expect(find.byKey(const ValueKey('confirmationMatches-unmet')), findsOneWidget);
  });
}
