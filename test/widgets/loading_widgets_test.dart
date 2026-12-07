import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shimmer/shimmer.dart';

import 'package:lahiyarouwa/core/theme/palette.dart';
import 'package:lahiyarouwa/widgets/app_loader.dart';
import 'package:lahiyarouwa/widgets/skeleton.dart';

void main() {
  tearDown(() => Palette.dark = false);

  testWidgets('AppLoader : points qui rebondissent, roses par défaut', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Center(child: AppLoader())),
    );
    // La classe du package n'est pas exportée : on la reconnaît à son nom.
    final dots = find.byWidgetPredicate(
      (w) => w.runtimeType.toString() == 'StaggeredDotsWave',
    );
    expect(dots, findsOneWidget);
    final widget = tester.widget(dots) as dynamic;
    expect(widget.color, const Color(0xFFD81B60));
    expect(widget.size, 48.0);
  });

  testWidgets('SkeletonList : bandeau et cartes sous un shimmer', (
    tester,
  ) async {
    for (final dark in [false, true]) {
      Palette.dark = dark;
      await tester.pumpWidget(
        MaterialApp(
          // Clé différente : l'app reconstruit tout au changement de thème.
          home: Scaffold(
            body: SkeletonList(key: ValueKey(dark), count: 3, header: true),
          ),
        ),
      );
      expect(find.byType(Shimmer), findsOneWidget);
      // Bandeau + 3 cartes × (pastille + 3 lignes).
      expect(find.byType(SkeletonBox), findsNWidgets(1 + 3 * 4));
      final shimmer = tester.widget<Shimmer>(find.byType(Shimmer));
      final first = (shimmer.gradient as LinearGradient).colors.first;
      expect(first, dark ? const Color(0xFF2A2529) : const Color(0xFFF1E6EA));
    }
  });
}
