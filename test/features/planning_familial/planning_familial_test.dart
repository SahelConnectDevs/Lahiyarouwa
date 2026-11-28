import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/utils/load_status.dart';
import 'package:lahiyarouwa/features/planning_familial/data/models/pf_method_model.dart';
import 'package:lahiyarouwa/features/planning_familial/data/models/pf_record_model.dart';
import 'package:lahiyarouwa/features/planning_familial/data/planning_familial_repository.dart';
import 'package:lahiyarouwa/features/planning_familial/providers/planning_familial_provider.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockPfRepository extends Mock implements PlanningFamilialRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

const pillJson = {
  'id': 'm1',
  'code': 'pilule',
  'nom': 'Pilule',
  'categorie': 'courte',
  'efficacite': 'depend_usage',
  'hormonale': true,
  'avantages': ['Réversible'],
  'rappel': {'mode': 'quotidien', 'intervalleJours': 28},
};

const currentJson = {
  'id': 'r1',
  'statut': 'en_cours',
  'methode': pillJson,
  'dateDebut': '2026-10-01T00:00:00.000Z',
  'heureRappel': '21:00',
  'prochainRappel': {
    'mode': 'quotidien',
    'echeance': '2026-10-29T00:00:00.000Z',
    'joursRestants': -2,
    'enRetard': true,
    'aPrevoir': true,
    'heure': '21:00',
  },
};

void main() {
  setUpAll(() => registerFallbackValue(DateTime(2026)));

  group('modèles', () {
    test('méthode et méthode suivie', () {
      final record = PfRecordModel.fromJson(currentJson);
      expect(record.enCours, isTrue);
      expect(record.methode.rappelMode, RappelMode.quotidien);
      expect(record.methode.avantages, ['Réversible']);
      expect(record.prochainRappel?.whenLabel, 'En retard de 2 jours');
      expect(record.prochainRappel?.title, 'Nouvelle plaquette');
    });

    test('la contraception d\'urgence ne se suit pas', () {
      final method = PfMethodModel.fromJson({
        ...pillJson,
        'categorie': 'urgence',
      });
      expect(method.canBeFollowed, isFalse);
    });
  });

  group('PlanningFamilialRepository', () {
    late MockApiClient api;
    late PlanningFamilialRepository repository;

    setUp(() {
      api = MockApiClient();
      repository = PlanningFamilialRepository(api);
    });

    test('aucune méthode en cours : null', () async {
      when(
        () => api.get('/planification/ma-methode'),
      ).thenAnswer((_) async => ok(null));
      expect(await repository.fetchCurrent(), isNull);
    });

    test('commence une méthode avec l\'heure du rappel', () async {
      when(
        () => api.post('/planification/ma-methode', data: any(named: 'data')),
      ).thenAnswer((_) async => ok(currentJson));

      await repository.start(
        methode: 'pilule',
        dateDebut: DateTime(2026, 10, 1),
        heureRappel: '21:00',
      );

      verify(
        () => api.post(
          '/planification/ma-methode',
          data: {
            'methode': 'pilule',
            'dateDebut': '2026-10-01',
            'heureRappel': '21:00',
          },
        ),
      ).called(1);
    });

    test('renouvellement et arrêt', () async {
      when(
        () => api.post(any(), data: any(named: 'data')),
      ).thenAnswer((_) async => ok(currentJson));

      await repository.renew(DateTime(2026, 10, 29));
      await repository.stop(date: DateTime(2026, 11, 2), raison: 'Autre');

      verify(
        () => api.post(
          '/planification/ma-methode/renouvellement',
          data: {'date': '2026-10-29'},
        ),
      ).called(1);
      verify(
        () => api.post(
          '/planification/ma-methode/arret',
          data: {'date': '2026-11-02', 'raison': 'Autre'},
        ),
      ).called(1);
    });
  });

  group('PlanningFamilialProvider', () {
    late MockPfRepository repository;
    late PlanningFamilialProvider provider;
    final pill = PfMethodModel.fromJson(pillJson);
    final current = PfRecordModel.fromJson(currentJson);
    final stopped = PfRecordModel.fromJson({
      ...currentJson,
      'statut': 'arretee',
      'prochainRappel': null,
    });

    setUp(() {
      repository = MockPfRepository();
      provider = PlanningFamilialProvider(repository);
      when(() => repository.fetchMethods()).thenAnswer((_) async => [pill]);
      when(() => repository.fetchCurrent()).thenAnswer((_) async => current);
      when(() => repository.fetchHistory()).thenAnswer((_) async => [current]);
    });

    test('charge catalogue, méthode en cours et historique', () async {
      await provider.load();
      expect(provider.status, LoadStatus.loaded);
      expect(provider.current?.id, 'r1');
      expect(provider.pastMethods, isEmpty);
    });

    test('start n\'envoie l\'heure que pour la pilule', () async {
      final injectable = PfMethodModel.fromJson({
        ...pillJson,
        'code': 'injectable',
        'rappel': {'mode': 'intervalle'},
      });
      when(
        () => repository.start(
          methode: any(named: 'methode'),
          dateDebut: any(named: 'dateDebut'),
          heureRappel: any(named: 'heureRappel'),
        ),
      ).thenAnswer((_) async => current);

      await provider.start(injectable, DateTime(2026, 10, 1), heure: '21:00');

      verify(
        () => repository.start(
          methode: 'injectable',
          dateDebut: DateTime(2026, 10, 1),
          heureRappel: null,
        ),
      ).called(1);
    });

    test('arrêt : plus de méthode en cours', () async {
      when(
        () => repository.stop(
          date: any(named: 'date'),
          raison: any(named: 'raison'),
        ),
      ).thenAnswer((_) async => stopped);
      when(() => repository.fetchHistory()).thenAnswer((_) async => [stopped]);
      await provider.load();

      final ok = await provider.stop(DateTime(2026, 11, 2));

      expect(ok, isTrue);
      expect(provider.current, isNull);
      expect(provider.pastMethods.single.id, 'r1');
    });

    test('erreur de validation : premier message de champ', () async {
      when(() => repository.renew(any())).thenThrow(
        const ValidationException('Données invalides.', {
          'date': 'Cette méthode ne se renouvelle pas.',
        }),
      );

      final ok = await provider.renew(DateTime(2026, 10, 2));

      expect(ok, isFalse);
      expect(provider.errorMessage, 'Cette méthode ne se renouvelle pas.');
    });
  });
}
