import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/typography.dart';

void main() {
  testWidgets('headlineXl matches test.html (40/48 w800)', (WidgetTester tester) async {
    final s = CpTypography.headlineXl();
    expect(s.fontSize, 40);
    expect(s.fontWeight, FontWeight.w800);
  });

  testWidgets('bodyMd matches test.html (16/24 w400)', (WidgetTester tester) async {
    final s = CpTypography.bodyMd();
    expect(s.fontSize, 16);
    expect(s.fontWeight, FontWeight.w400);
  });

  testWidgets('labelMd matches test.html (12 w500, ls 0.05em)', (WidgetTester tester) async {
    final s = CpTypography.labelMd();
    expect(s.fontSize, 12);
    expect(s.letterSpacing, closeTo(12 * 0.05, 0.001));
  });

  testWidgets('legacy alias still resolves', (WidgetTester tester) async {
    expect(CpTypography.h2().fontSize, CpTypography.headlineMd().fontSize);
  });
}
