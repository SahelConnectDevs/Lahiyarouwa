import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/features/grossesse/data/grossesse_repository.dart';
import 'package:lahiyarouwa/features/grossesse/data/models/pregnancy_model.dart';
import 'package:lahiyarouwa/features/grossesse/providers/grossesse_provider.dart';
import 'package:lahiyarouwa/widgets/tab_maman_widget.dart';

import '../support/app_services.dart';

class MockGrossesseRepository extends Mock implements GrossesseRepository {}

PregnancyModel pregnancyAt(int semaine, int jour, int trimestre) {
  final done = semaine * 7 + jour;
  return PregnancyModel(
    id: 'p1',
    ddr: DateTime(2026, 6, 1),
    termePrevu: DateTime(2027, 3, 8),
    semaine: semaine,
    jour: jour,
    joursRestants: 280 - done,
    trimestre: trimestre,
  );
}

/// Onglet « Maman » : la progression suit la grossesse enregistrée.
void main() {
  test('pregnancyProgress : part faite entre la DDR et le terme', () {
    expect(pregnancyProgress(pregnancyAt(0, 0, 1)), 0);
    expect(pregnancyProgress(pregnancyAt(20, 0, 2)), 0.5);
    expect(pregnancyProgress(pregnancyAt(40, 0, 3)), 1);
    // Terme dépassé : joursRestants négatif, plafonné à 100 %.
    expect(pregnancyProgress(pregnancyAt(41, 2, 3)), 1);
  });

  test('trimestreLabel', () {
    expect(trimestreLabel(1), '1ᵉʳ trimestre');
    expect(trimestreLabel(2), '2ᵉ trimestre');
    expect(trimestreLabel(3), '3ᵉ trimestre');
  });

  Future<void> pump(WidgetTester tester, PregnancyModel? pregnancy) async {
    final repository = MockGrossesseRepository();
    when(() => repository.fetchCurrent()).thenAnswer((_) async => pregnancy);
    when(() => repository.fetchCpn()).thenAnswer((_) async => []);
    final grossesse = GrossesseProvider(repository);
    await grossesse.load();
    await tester.pumpWidget(
      withAppServices(
        const MaterialApp(home: Scaffold(body: TabMamanWidget())),
        providers: [ChangeNotifierProvider.value(value: grossesse)],
      ),
    );
    await tester.pump();
  }

  testWidgets('affiche la semaine, le trimestre et le pourcentage réels', (
    tester,
  ) async {
    await pump(tester, pregnancyAt(30, 2, 3));
    expect(find.text('3ᵉ trimestre'), findsOneWidget);
    expect(find.text('30 SA + 2 j'), findsOneWidget);
    expect(find.text('76 %'), findsOneWidget);
    expect(find.text('24 SA + 3 j'), findsNothing);
    expect(
      find.bySemanticsLabel(
        '3ᵉ trimestre, 30 semaines et 2 jours, 76 % du parcours',
      ),
      findsOneWidget,
    );
  });

  testWidgets('sans grossesse : invite à indiquer la DDR, pas d’anneau', (
    tester,
  ) async {
    await pump(tester, null);
    expect(find.textContaining('dernières règles'), findsOneWidget);
    expect(find.text('Votre progression'), findsNothing);
    expect(find.textContaining('%'), findsNothing);
  });
}
