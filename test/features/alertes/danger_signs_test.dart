import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/features/alertes/data/alerte_repository.dart';
import 'package:lahiyarouwa/features/alertes/providers/alerte_provider.dart';
import 'package:lahiyarouwa/features/alertes/screens/danger_signs_page.dart';

import '../../support/app_services.dart';

class MockAlerteRepository extends Mock implements AlerteRepository {}

void main() {
  late MockAlerteRepository repository;

  setUpAll(() => registerFallbackValue(FakeRecorder.voice));

  setUp(() {
    repository = MockAlerteRepository();
    when(
      () => repository.signal(
        signe: any(named: 'signe'),
        details: any(named: 'details'),
      ),
    ).thenAnswer((_) async => 'a1');
  });

  Widget app({FakeReader? reader}) => withAppServices(
    const MaterialApp(home: DangerSignsPage()),
    reader: reader,
    providers: [
      ChangeNotifierProvider(create: (_) => AlerteProvider(repository)),
    ],
  );

  group('AlerteProvider', () {
    test('erreur réseau : rien n’est parti', () async {
      when(
        () => repository.signal(
          signe: any(named: 'signe'),
          details: any(named: 'details'),
        ),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      final provider = AlerteProvider(repository);
      expect(await provider.signal('Forte fièvre'), SignalResult.failed);
      expect(provider.errorMessage, 'Pas de connexion.');
      expect(provider.isSending, isFalse);
    });

    test('signalement puis message vocal joint', () async {
      when(() => repository.attachVoice(any(), any())).thenAnswer((_) async {});
      final provider = AlerteProvider(repository);
      final result = await provider.signal(
        'Forte fièvre',
        voice: FakeRecorder.voice,
      );
      expect(result, SignalResult.sent);
      verify(() => repository.attachVoice('a1', FakeRecorder.voice)).called(1);
    });

    test(
      'vocal refusé (trop gros) : le signalement est quand même parti',
      () async {
        when(
          () => repository.attachVoice(any(), any()),
        ).thenThrow(const ServerException('Trop volumineux', statusCode: 413));
        final provider = AlerteProvider(repository);
        final result = await provider.signal(
          'Forte fièvre',
          voice: FakeRecorder.voice,
        );
        expect(result, SignalResult.sentWithoutVoice);
      },
    );
  });

  testWidgets('liste les signes, se lit à voix haute, mène au signalement', (
    tester,
  ) async {
    final reader = FakeReader();
    await tester.pumpWidget(app(reader: reader));
    expect(find.text('Saignement par le vagin'), findsOneWidget);

    await tester.tap(find.text('Écouter'));
    await tester.pumpAndSettle();
    expect(reader.spoken.single.$1, startsWith('Signes de danger.'));
    expect(reader.spoken.single.$2, 'fr-FR');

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
    verifyNever(() => repository.attachVoice(any(), any()));
  });

  testWidgets('signalement avec un message vocal', (tester) async {
    when(() => repository.attachVoice(any(), any())).thenAnswer((_) async {});
    await tester.pumpWidget(app());
    await tester.tap(find.text('Signaler un signe à mon agent'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Convulsions'));
    await tester.pump();
    await tester.scrollUntilVisible(
      find.text('Enregistrer un message vocal'),
      200,
      // La liste de l'écran, pas le champ de texte (lui aussi défilable).
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Enregistrer un message vocal'));
    await tester.pump();
    await tester.tap(find.text('Arrêter'));
    await tester.pumpAndSettle();
    expect(find.text('Message vocal · 0:05'), findsOneWidget);

    await tester.tap(find.text('Signaler'));
    await tester.pumpAndSettle();
    expect(find.text('Signalement envoyé'), findsOneWidget);
    verify(() => repository.attachVoice('a1', FakeRecorder.voice)).called(1);
  });

  testWidgets('micro refusé : explication', (tester) async {
    final recorder = FakeRecorder()..allowed = false;
    await tester.pumpWidget(
      withAppServices(
        const MaterialApp(home: DangerSignsPage()),
        recorder: recorder,
        providers: [
          ChangeNotifierProvider(create: (_) => AlerteProvider(repository)),
        ],
      ),
    );
    await tester.tap(find.text('Signaler un signe à mon agent'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Enregistrer un message vocal'),
      200,
      // La liste de l'écran, pas le champ de texte (lui aussi défilable).
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Enregistrer un message vocal'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Autorisez l’accès au micro'), findsOneWidget);
  });
}
