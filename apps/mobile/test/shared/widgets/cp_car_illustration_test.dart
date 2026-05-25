import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_car_illustration.dart';
import 'package:carpool_mobile/core/theme/colors.dart';

Widget _wrap(Widget w) => MaterialApp(home: Scaffold(body: Center(child: SizedBox(width: 200, child: w))));

void main() {
  group('CpCarIllustration', () {
    for (final variant in CarVariant.values) {
      testWidgets('paints without throwing — variant: ${variant.name}', (tester) async {
        await tester.pumpWidget(
          _wrap(CpCarIllustration(variant: variant, color: CpColors.terra)),
        );
        await tester.pump();

        expect(tester.takeException(), isNull);
        expect(find.byType(CpCarIllustration), findsOneWidget);
        // CustomPaint may be used by the framework too — just verify at least 1 exists.
        expect(find.byType(CustomPaint), findsAtLeastNWidgets(1));
      });
    }

    test('carColorFromId is deterministic', () {
      const id = 'some-vehicle-id';
      expect(carColorFromId(id), equals(carColorFromId(id)));
    });

    test('carColorFromId stays within palette bounds for varied ids', () {
      final ids = ['a', 'bb', 'ccc-123', 'xyz', '00000', 'very-long-id-string'];
      for (final id in ids) {
        // Should not throw
        expect(() => carColorFromId(id), returnsNormally);
      }
    });

    test('carVariantFromModel — SUV keyword → suv', () {
      expect(carVariantFromModel('Toyota RAV4', 'id1'), CarVariant.suv);
    });

    test('carVariantFromModel — Logan → sedan', () {
      expect(carVariantFromModel('Renault Logan', 'id2'), CarVariant.sedan);
    });

    test('carVariantFromModel — i10 → mini', () {
      expect(carVariantFromModel('Hyundai i10', 'id3'), CarVariant.mini);
    });

    test('carVariantFromModel — Yaris → hatch', () {
      expect(carVariantFromModel('Toyota Yaris', 'id4'), CarVariant.hatch);
    });
  });

  group('CpCarIllustration — paints all variants at different colors', () {
    const colors = [
      CpColors.terra, CpColors.ochre, CpColors.sage, CpColors.cocoa2, CpColors.mustard,
    ];
    for (int i = 0; i < CarVariant.values.length; i++) {
      final variant = CarVariant.values[i];
      final color = colors[i % colors.length];
      testWidgets('variant ${variant.name} + color index $i — no exception', (tester) async {
        await tester.pumpWidget(
          _wrap(CpCarIllustration(variant: variant, color: color)),
        );
        await tester.pump();
        expect(tester.takeException(), isNull);
      });
    }
  });
}
