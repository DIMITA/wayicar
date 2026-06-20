import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:carpool_mobile/core/theme/app_theme.dart';
import 'package:carpool_mobile/core/theme/colors.dart';

void main() {
  setUpAll(() {
    // Disable google_fonts network requests in tests
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  testWidgets('theme uses M3 palette', (WidgetTester tester) async {
    final t = buildAppTheme();
    expect(t.useMaterial3, isTrue);
    expect(t.colorScheme.primary, CpColors.primary);
    expect(t.colorScheme.outline, CpColors.outline);
    expect(t.scaffoldBackgroundColor, CpColors.background);
  });
}
