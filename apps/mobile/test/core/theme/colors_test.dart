import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/colors.dart';

void main() {
  test('M3 primary tokens match test.html', () {
    expect(CpColors.primary, const Color(0xFF012D1D));
    expect(CpColors.surface, const Color(0xFFFBF8FF));
    expect(CpColors.surfaceContainer, const Color(0xFFEDECFF));
    expect(CpColors.outlineVariant, const Color(0xFFC1C8C2));
    expect(CpColors.tertiaryContainer, const Color(0xFF77131C));
    expect(CpColors.error, const Color(0xFFBA1A1A));
  });

  test('deprecated aliases remap to new palette (build-compat)', () {
    expect(CpColors.cocoa, CpColors.primary);
    expect(CpColors.paper, CpColors.surface);
    expect(CpColors.cream, CpColors.surfaceContainerLowest);
  });
}
