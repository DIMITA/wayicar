import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/assistant/assistant_repository.dart';
import 'package:wayicar/features/assistant/assistant_screen.dart';

import '../../helpers/pump_app.dart';

class _MockAssistant extends Mock implements AssistantRepository {}

void main() {
  late _MockAssistant assistant;

  setUp(() => assistant = _MockAssistant());

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const AssistantScreen(),
        overrides: [assistantRepositoryProvider.overrideWithValue(assistant)],
      );

  Future<void> ask(WidgetTester tester, String question) async {
    await tester.enterText(find.byType(TextField), question);
    await tester.tap(find.byTooltip('Envoyer'));
    await tester.pumpAndSettle();
  }

  testWidgets('answers and carries on the same conversation', (tester) async {
    when(() => assistant.ask(any(), conversationId: any(named: 'conversationId')))
        .thenAnswer((_) async => const Success(AssistantReply('Elle est confirmée.', 'c1')));
    await pump(tester);
    await tester.tap(find.text('Où en est ma réservation ?'));
    await tester.pumpAndSettle();
    expect(find.text('Elle est confirmée.'), findsOneWidget);
    await ask(tester, 'Et la caution ?');
    verify(() => assistant.ask('Et la caution ?', conversationId: 'c1')).called(1);
  });

  testWidgets('a failure gives the question back', (tester) async {
    when(() => assistant.ask(any(), conversationId: any(named: 'conversationId'))).thenAnswer(
      (_) async => const Failure(AppFailure(code: 'AI_UNAVAILABLE', message: 'Pas disponible pour le moment.')),
    );
    await pump(tester);
    await ask(tester, 'Ma caution ?');
    expect(find.text('Pas disponible pour le moment.'), findsOneWidget);
    expect(tester.widget<TextField>(find.byType(TextField)).controller!.text, 'Ma caution ?');
  });
}
