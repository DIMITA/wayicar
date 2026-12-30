import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/core/theme/app_typography.dart';

void main() {
  test('Figma letter-spacing is a percentage of the font size', () {
    expect(AppTypography.display32.letterSpacing, closeTo(-0.32, 1e-9));
    expect(AppTypography.h1.letterSpacing, closeTo(-0.12, 1e-9));
    expect(AppTypography.surtitre11.letterSpacing, closeTo(0.66, 1e-9));
  });

  testWidgets('Material adds no letter-spacing of its own', (tester) async {
    late TextTheme styles;
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.light(),
      home: Builder(builder: (context) {
        styles = context.textStyles;
        return const SizedBox.shrink();
      }),
    ));

    for (final style in [styles.bodyLarge, styles.bodyMedium, styles.bodySmall, styles.labelMedium, styles.labelSmall]) {
      expect(style!.letterSpacing, 0);
    }
  });
}
