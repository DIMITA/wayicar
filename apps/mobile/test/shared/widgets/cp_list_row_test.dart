import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_list_row.dart';
import 'package:carpool_mobile/shared/widgets/cp_progress_bar.dart';

void main() {
  testWidgets('CpListRow shows title + subtitle', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CpListRow(
            title: 'Pape · Dakar → Saint-Louis',
            subtitle: 'En cours de trajet',
          ),
        ),
      ),
    );
    expect(find.text('Pape · Dakar → Saint-Louis'), findsOneWidget);
    expect(find.text('En cours de trajet'), findsOneWidget);
  });

  testWidgets('CpProgressBar builds with value', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CpProgressBar(value: 0.66),
        ),
      ),
    );
    expect(find.byType(CpProgressBar), findsOneWidget);
  });
}
