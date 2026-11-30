import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../support/app_services.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/utils/load_status.dart';
import 'package:lahiyarouwa/features/nutrition/data/models/nutrition_models.dart';
import 'package:lahiyarouwa/features/nutrition/data/nutrition_repository.dart';
import 'package:lahiyarouwa/features/nutrition/providers/nutrition_provider.dart';
import 'package:lahiyarouwa/features/nutrition/screens/nutrition_page.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockNutritionRepository extends Mock implements NutritionRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

const fiche = {
  'code': 'enfant-6-8-mois',
  'titre': '6 à 8 mois : premières bouillies enrichies',
  'contenu': 'Continuez le sein.',
  'periode': 'enfant',
  'aliments': ['Bouillie de mil'],
  'aEviter': ['Sucre'],
};

void main() {
  test('NutritionForMe lit les 3 blocs', () {
    final forMe = NutritionForMe.fromJson({
      'grossesse': {
        'semaine': 20,
        'fiches': [
          {...fiche, 'code': 'g', 'periode': 'grossesse'},
        ],
      },
      'allaitement': <dynamic>[],
      'enfants': [
        {
          'enfant': {'id': 'c1', 'prenom': 'Awa', 'ageMois': 7},
          'fiches': [fiche],
        },
      ],
    });
    expect(forMe.semaineGrossesse, 20);
    expect(forMe.enfants.single.prenom, 'Awa');
    expect(forMe.enfants.single.fiches.single.aliments, ['Bouillie de mil']);
    expect(forMe.isEmpty, isFalse);
  });

  test('NutritionRepository : pour moi et par période', () async {
    final api = MockApiClient();
    when(
      () => api.get('/nutrition/pour-moi', queryParameters: {'langue': 'fr'}),
    ).thenAnswer(
      (_) async => ok({'grossesse': null, 'allaitement': [], 'enfants': []}),
    );
    when(
      () => api.get(
        '/nutrition',
        queryParameters: {'periode': 'enfant', 'langue': 'fr'},
      ),
    ).thenAnswer((_) async => ok([fiche]));
    final repository = NutritionRepository(api);

    expect((await repository.fetchForMe()).isEmpty, isTrue);
    expect(
      (await repository.fetchByPeriod('enfant')).single.code,
      fiche['code'],
    );
  });

  group('NutritionProvider', () {
    late MockNutritionRepository repository;
    late NutritionProvider provider;

    setUp(() {
      repository = MockNutritionRepository();
      provider = NutritionProvider(repository);
    });

    test('erreur réseau', () async {
      when(
        () => repository.fetchForMe(langue: any(named: 'langue')),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await provider.load();
      expect(provider.status, LoadStatus.error);
      expect(provider.errorMessage, 'Pas de connexion.');
    });

    test('une période n’est chargée qu’une fois', () async {
      when(
        () => repository.fetchByPeriod('enfant', langue: any(named: 'langue')),
      ).thenAnswer((_) async => [NutritionFicheModel.fromJson(fiche)]);
      await provider.loadPeriod('enfant');
      await provider.loadPeriod('enfant');
      verify(
        () => repository.fetchByPeriod('enfant', langue: any(named: 'langue')),
      ).called(1);
      expect(provider.byPeriod('enfant'), hasLength(1));
    });
  });

  group('NutritionPage', () {
    late MockNutritionRepository repository;

    Widget app() => withAppServices(
      const MaterialApp(home: NutritionPage()),
      providers: [
        ChangeNotifierProvider(create: (_) => NutritionProvider(repository)),
      ],
    );

    setUp(() {
      repository = MockNutritionRepository();
      when(
        () => repository.fetchByPeriod(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => []);
    });

    testWidgets('fiches de l’enfant, dépliables', (tester) async {
      when(
        () => repository.fetchForMe(langue: any(named: 'langue')),
      ).thenAnswer(
        (_) async => NutritionForMe(
          enfants: [
            ChildNutrition(
              childId: 'c1',
              prenom: 'Awa',
              ageMois: 7,
              fiches: [NutritionFicheModel.fromJson(fiche)],
            ),
          ],
        ),
      );
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      expect(find.text('Awa · 7 mois'), findsOneWidget);
      await tester.tap(find.text('6 à 8 mois : premières bouillies enrichies'));
      await tester.pumpAndSettle();
      expect(find.text('Bouillie de mil'), findsOneWidget);
      expect(find.text('À éviter'), findsOneWidget);
    });

    testWidgets('rien de personnalisé', (tester) async {
      when(
        () => repository.fetchForMe(langue: any(named: 'langue')),
      ).thenAnswer((_) async => const NutritionForMe());
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Rien de personnalisé pour l’instant'), findsOneWidget);
    });

    testWidgets('erreur : Réessayer', (tester) async {
      when(
        () => repository.fetchForMe(langue: any(named: 'langue')),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Réessayer'), findsOneWidget);
    });
  });
}
