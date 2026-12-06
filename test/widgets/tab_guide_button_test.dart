import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/features/lecture/data/tab_guide_repository.dart';
import 'package:lahiyarouwa/features/lecture/providers/tab_guide_provider.dart';
import 'package:lahiyarouwa/features/lecture/tab_guides.dart';
import 'package:lahiyarouwa/widgets/tab_guide_button.dart';

import '../support/app_services.dart';

Widget _screen(String onglet) => MaterialApp(
  home: Scaffold(
    body: Center(child: TabGuideButton(onglet: onglet)),
  ),
);

Future<TabGuideProvider> _guidesIn(
  String langue,
  Map<String, TabGuideText> guides,
) async {
  final repository = MockTabGuideRepository();
  when(() => repository.fetch(langue)).thenAnswer((_) async => guides);
  final provider = TabGuideProvider(repository);
  await provider.changeLanguage(langue);
  return provider;
}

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

  testWidgets('lit la traduction publiée', (tester) async {
    final reader = FakeReader();
    final guides = await _guidesIn('ha', {
      'cpn': (texte: 'Wannan shafi…', langue: 'ha', audio: null),
    });

    await tester.pumpWidget(
      withAppServices(_screen('cpn'), reader: reader, guides: guides),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.volume_up_rounded));
    await tester.pumpAndSettle();

    expect(reader.spoken.single.$1, 'Wannan shafi…');
    // Écran sans traduction : copie française intégrée.
    expect(guides.guide('plus'), (
      texte: TabGuides.plus,
      langue: 'fr',
      audio: null,
    ));
  });

  testWidgets('fait écouter l’enregistrement, et lit le texte s’il échoue', (
    tester,
  ) async {
    final reader = FakeReader();
    final player = FakePlayer();
    const url = 'https://api.example/api/guides/cpn/ha/audio?v=1';
    final guides = await _guidesIn('ha', {
      'cpn': (texte: TabGuides.cpn, langue: 'fr', audio: url),
    });

    await tester.pumpWidget(
      MultiProvider(
        providers: appServices(reader: reader, player: player, guides: guides),
        child: _screen('cpn'),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.volume_up_rounded));
    await tester.pumpAndSettle();
    expect(player.played, [url]);
    expect(reader.spoken, isEmpty);

    // Arrêt, puis échec de lecture (hors ligne) : repli sur le texte.
    await tester.tap(find.byIcon(Icons.stop_rounded));
    await tester.pumpAndSettle();
    player.failUrl = true;
    await tester.tap(find.byIcon(Icons.volume_up_rounded));
    await tester.pumpAndSettle();
    expect(reader.spoken.single.$1, TabGuides.cpn);
  });
}
