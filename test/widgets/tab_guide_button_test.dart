import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:lahiyarouwa/features/lecture/providers/tab_guide_provider.dart';
import 'package:lahiyarouwa/features/lecture/tab_guides.dart';
import 'package:lahiyarouwa/widgets/tab_guide_button.dart';

import '../support/app_services.dart';

Widget _screen(String onglet) => MaterialApp(
  home: Scaffold(
    body: Center(child: TabGuideButton(onglet: onglet)),
  ),
);

void main() {
  testWidgets('lit l’explication française intégrée, puis l’arrête', (
    tester,
  ) async {
    final reader = FakeReader();
    await tester.pumpWidget(
      withAppServices(_screen('contractions'), reader: reader),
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
  });

  testWidgets('lit la traduction publiée, avec la voix de sa langue', (
    tester,
  ) async {
    final reader = FakeReader();
    final repository = MockTabGuideRepository();
    when(
      () => repository.fetch('ha'),
    ).thenAnswer((_) async => {'cpn': (texte: 'Wannan shafi…', langue: 'ha')});
    final guides = TabGuideProvider(repository);
    await guides.changeLanguage('ha');

    await tester.pumpWidget(
      withAppServices(_screen('cpn'), reader: reader, guides: guides),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.volume_up_rounded));
    await tester.pumpAndSettle();

    expect(reader.spoken.single.$1, 'Wannan shafi…');
    // Écran sans traduction : copie française intégrée.
    expect(guides.guide('plus'), (texte: TabGuides.plus, langue: 'fr'));
  });
}
