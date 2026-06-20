import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_top_app_bar.dart';
import 'package:carpool_mobile/shared/widgets/cp_bottom_nav.dart';

void main() {
  testWidgets('CpTopAppBar shows wordmark', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(appBar: CpTopAppBar()),
      ),
    );
    expect(find.text('carPool'), findsOneWidget);
  });

  testWidgets('CpBottomNav taps report index', (tester) async {
    var idx = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          bottomNavigationBar: CpBottomNav(
            currentIndex: 0,
            onTap: (i) => idx = i,
            items: const [
              CpNavItem(icon: Icons.search, activeIcon: Icons.search, label: 'Search'),
              CpNavItem(
                icon: Icons.directions_car_outlined,
                activeIcon: Icons.directions_car,
                label: 'Trips',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.tap(find.text('Trips'));
    expect(idx, 1);
  });
}
