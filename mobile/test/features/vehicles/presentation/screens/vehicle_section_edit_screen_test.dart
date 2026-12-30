import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_section_edit_screen.dart';

import '../../vehicle_screen_harness.dart';

void main() {
  testWidgets('handover hours are picked on a 24-hour clock on a phone set to 12-hour time', (tester) async {
    tester.platformDispatcher.alwaysUse24HourFormatTestValue = false;
    addTearDown(tester.platformDispatcher.clearAlwaysUse24HourTestValue);
    await VehicleHarness().pump(
      tester,
      const VehicleSectionEditScreen(vehicleId: 'v1', section: VehicleSection.location),
    );
    await tester.pumpAndSettle();
    final field = find.descendant(
      of: find.ancestor(of: find.text('Remise à partir de'), matching: find.byType(Column)).first,
      matching: find.byType(TextField),
    );

    await tapVisible(tester, field);
    await tester.pumpAndSettle();

    expect(MediaQuery.alwaysUse24HourFormatOf(tester.element(find.text('Valider'))), isTrue);
  });
}
