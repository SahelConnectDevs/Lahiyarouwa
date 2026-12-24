import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lahiyarouwa/core/theme/palette.dart';

void main() {
  tearDown(() => Palette.dark = false);

  test('en clair, les couleurs restent telles quelles', () {
    expect(Palette.c(0xFFFFFBFC), const Color(0xFFFFFBFC));
    expect(Palette.c(0xFF25242A), const Color(0xFF25242A));
    expect(Palette.surface, Colors.white);
  });

  group('en sombre', () {
    setUp(() => Palette.dark = true);

    double lightness(Color c) => HSLColor.fromColor(c).lightness;

    test('les fonds clairs deviennent sombres', () {
      expect(lightness(Palette.c(0xFFFFFBFC)), lessThan(0.2));
      expect(lightness(Palette.bg(0xFFFFE7EF)), lessThan(0.2));
      expect(Palette.surface, isNot(Colors.white));
    });

    test('les encres deviennent claires', () {
      expect(lightness(Palette.c(0xFF25242A)), greaterThan(0.8));
      expect(lightness(Palette.fg(0xFF777780)), greaterThan(0.6));
    });

    test('les couleurs d’accent et les ombres ne changent pas', () {
      expect(Palette.c(0xFFD81B60), const Color(0xFFD81B60));
      expect(Palette.c(0xFF278451), const Color(0xFF278451));
      expect(Palette.c(0x14000000), const Color(0x14000000));
    });

    test('bg ne touche pas aux encres, fg ne touche pas aux fonds', () {
      expect(Palette.bg(0xFF25242A), const Color(0xFF25242A));
      expect(Palette.fg(0xFFFFFFFF), const Color(0xFFFFFFFF));
    });

    test('un accent en texte est éclairci jusqu’à 4,5:1 (WCAG AA)', () {
      final pink = Palette.fg(0xFFD81B60);
      expect(pink, isNot(const Color(0xFFD81B60)));
      expect(
        Palette.contrast(pink, const Color(0xFF3D3539)),
        greaterThanOrEqualTo(4.5),
      );
      // Même teinte : toujours un rose.
      expect(
        HSLColor.fromColor(pink).hue,
        closeTo(HSLColor.fromColor(const Color(0xFFD81B60)).hue, 1),
      );
    });
  });
}
