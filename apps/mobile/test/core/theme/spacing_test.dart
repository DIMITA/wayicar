import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/theme/spacing.dart';

void main() {
  test('spacing scale matches test.html tokens', () {
    expect(CpSpacing.base, 8);
    expect(CpSpacing.inlineGap, 12);
    expect(CpSpacing.stackGap, 16);
    expect(CpSpacing.containerMargin, 20);
    expect(CpSpacing.sectionPadding, 32);
  });

  test('brutalist shadow is a sharp offset (no blur)', () {
    expect(CpShadows.brutalist.first.blurRadius, 0);
    expect(CpShadows.brutalist.first.offset, const Offset(2, 2));
  });
}
