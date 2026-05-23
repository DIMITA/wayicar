import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/presentation/phone_input_screen.dart';

void main() {
  testWidgets('PhoneInputScreen renders label + button', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: MaterialApp(home: PhoneInputScreen())));
    expect(find.text('Bienvenue sur carPool'), findsOneWidget);
    expect(find.text('Recevoir le code'), findsOneWidget);
  });
}
