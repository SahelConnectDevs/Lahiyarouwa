import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/features/alertes/data/alerte_repository.dart';
import 'package:lahiyarouwa/features/alertes/providers/alerte_provider.dart';
import 'package:lahiyarouwa/features/alertes/screens/danger_signs_page.dart';

class MockAlerteRepository extends Mock implements AlerteRepository {}

void main() {
  late MockAlerteRepository repository;

  setUp(() => repository = MockAlerteRepository());

  Widget app() => ChangeNotifierProvider(
    create: (_) => AlerteProvider(repository),
    child: const MaterialApp(home: DangerSignsPage()),
  );

  test('AlerteProvider : erreur réseau exposée', () async {
    when(
      () => repository.signal(
        signe: any(named: 'signe'),
        details: any(named: 'details'),
      ),
    ).thenThrow(const NetworkException('Pas de connexion.'));
    final provider = AlerteProvider(repository);
    expect(await provider.signal('Forte fièvre'), isFalse);
    expect(provider.errorMessage, 'Pas de connexion.');
    expect(provider.isSending, isFalse);
  });

  testWidgets('liste les signes et mène au signalement, qui est envoyé', (
    tester,
  ) async {
    when(
      () => repository.signal(
        signe: any(named: 'signe'),
        details: any(named: 'details'),
      ),
    ).thenAnswer((_) async {});
    await tester.pumpWidget(app());
    expect(find.text('Saignement par le vagin'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Chez le nouveau-né'), 200);
    expect(find.text('Ne tète plus ou refuse le sein'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Signaler un signe à mon agent'),
      -200,
    );

    await tester.tap(find.text('Signaler un signe à mon agent'));
    await tester.pumpAndSettle();
    expect(find.text('Quel signe ressentez-vous ?'), findsOneWidget);

    await tester.tap(find.text('Forte fièvre'));
    await tester.pump();
    await tester.tap(find.text('Signaler'));
    await tester.pumpAndSettle();
    expect(find.text('Signalement envoyé'), findsOneWidget);
    verify(
      () => repository.signal(signe: 'Forte fièvre', details: ''),
    ).called(1);
  });
}
