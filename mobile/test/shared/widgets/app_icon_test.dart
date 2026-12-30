import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/app_icon.dart';

void main() {
  const svg = '<svg width="24" height="24" viewBox="0 0 24 24"><path stroke-width="1.75"/></svg>';

  test('keeps the 1.75 px stroke of Figma at every size', () {
    expect(withConstantStroke(svg, 12), contains('stroke-width="3.5"'));
    expect(withConstantStroke(svg, 24), contains('stroke-width="1.75"'));
  });

  test('leaves an icon without a stroke alone', () {
    const filled = '<svg viewBox="0 0 24 24"><path fill="black"/></svg>';
    expect(withConstantStroke(filled, 12), filled);
  });
}
