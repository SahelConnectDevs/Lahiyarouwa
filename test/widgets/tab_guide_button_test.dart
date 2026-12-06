import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lahiyarouwa/features/lecture/tab_guides.dart';
import 'package:lahiyarouwa/widgets/tab_guide_button.dart';

import '../support/app_services.dart';

void main() {
  testWidgets(
    'lit l’explication de l’onglet, puis l’arrête au second toucher',
    (tester) async {
      final reader = FakeReader();
      await tester.pumpWidget(
        withAppServices(
          const MaterialApp(
            home: Scaffold(
              body: Center(
                child: TabGuideButton(
                  id: 'guide:contractions',
                  text: TabGuides.contractions,
                ),
              ),
            ),
          ),
          reader: reader,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byTooltip('Comment ça marche ?'), findsOneWidget);
      await tester.tap(find.byIcon(Icons.volume_up_rounded));
      await tester.pumpAndSettle();

      expect(reader.spoken.single.$1, TabGuides.contractions);
      expect(find.byIcon(Icons.stop_rounded), findsOneWidget);

      await tester.tap(find.byIcon(Icons.stop_rounded));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.volume_up_rounded), findsOneWidget);
    },
  );
}
