import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/utils/load_status.dart';
import 'package:lahiyarouwa/features/enfant/data/enfant_repository.dart';
import 'package:lahiyarouwa/features/enfant/data/models/child_model.dart';
import 'package:lahiyarouwa/features/enfant/providers/enfant_provider.dart';
import 'package:lahiyarouwa/features/vaccination/data/models/vaccine_entry_model.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockEnfantRepository extends Mock implements EnfantRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

const childJson = {
  'id': 'c1',
  'prenom': 'Awa',
  'dateNaissance': '2026-05-01T00:00:00.000Z',
  'sexe': 'F',
  'poidsNaissanceGrammes': 3200,
};

void main() {
  setUpAll(() => registerFallbackValue(DateTime(2026)));

  group('ChildModel', () {
    test('lit le JSON de l\'API', () {
      final child = ChildModel.fromJson(childJson);
      expect(child.id, 'c1');
      expect(child.sexe, ChildSex.fille);
      expect(child.poidsNaissanceGrammes, 3200);
    });

    test('âge lisible', () {
      final birth = ChildModel(
        id: 'x',
        prenom: 'X',
        dateNaissance: DateTime(2026, 1, 10),
      );
      expect(birth.ageLabel(now: DateTime(2026, 1, 20)), '10 jours');
      expect(birth.ageLabel(now: DateTime(2026, 2, 21)), '6 semaines');
      expect(birth.ageLabel(now: DateTime(2026, 9, 10)), '8 mois');
      expect(birth.ageLabel(now: DateTime(2029, 1, 10)), '3 ans');
    });
  });

  group('EnfantRepository', () {
    late MockApiClient api;
    late EnfantRepository repository;

    setUp(() {
      api = MockApiClient();
      repository = EnfantRepository(api);
    });

    test('liste les enfants', () async {
      when(() => api.get('/enfants')).thenAnswer((_) async => ok([childJson]));
      final children = await repository.fetchChildren();
      expect(children.single.prenom, 'Awa');
    });

    test('ajoute un enfant sans envoyer les champs vides', () async {
      when(
        () => api.post('/enfants', data: any(named: 'data')),
      ).thenAnswer((_) async => ok(childJson));

      await repository.addChild(
        prenom: 'Awa',
        dateNaissance: DateTime(2026, 5, 1),
      );

      verify(
        () => api.post(
          '/enfants',
          data: {'prenom': 'Awa', 'dateNaissance': '2026-05-01'},
        ),
      ).called(1);
    });

    test('calendrier et dose de l\'enfant passent son id', () async {
      when(
        () => api.get(
          '/vaccinations/calendrier',
          queryParameters: {'enfant': 'c1'},
        ),
      ).thenAnswer(
        (_) async => ok([
          {
            'vaccin': {'id': 'v1', 'nom': 'BCG', 'moment': 'À la naissance'},
            'datePrevue': '2026-05-01T00:00:00.000Z',
            'statut': 'fait',
            'doseRecue': {'id': 'd1', 'date': '2026-05-02T00:00:00.000Z'},
          },
        ]),
      );
      when(
        () => api.post('/vaccinations', data: any(named: 'data')),
      ).thenAnswer((_) async => ok({}));

      final calendar = await repository.fetchCalendar('c1');
      expect(calendar.single.doseId, 'd1');

      await repository.recordDose(
        childId: 'c1',
        vaccinId: 'v2',
        date: DateTime(2026, 6, 1),
      );
      verify(
        () => api.post(
          '/vaccinations',
          data: {'vaccin': 'v2', 'enfant': 'c1', 'date': '2026-06-01'},
        ),
      ).called(1);
    });

    test('annule une dose', () async {
      when(
        () => api.delete('/vaccinations/d1'),
      ).thenAnswer((_) async => ok(null));
      await repository.deleteDose('d1');
      verify(() => api.delete('/vaccinations/d1')).called(1);
    });
  });

  group('EnfantProvider', () {
    late MockEnfantRepository repository;
    late EnfantProvider provider;
    final awa = ChildModel.fromJson(childJson);
    final older = ChildModel(
      id: 'c0',
      prenom: 'Issa',
      dateNaissance: DateTime(2023, 1, 1),
    );

    setUp(() {
      repository = MockEnfantRepository();
      provider = EnfantProvider(repository);
    });

    test('charge les enfants', () async {
      when(() => repository.fetchChildren()).thenAnswer((_) async => [awa]);
      await provider.load();
      expect(provider.status, LoadStatus.loaded);
      expect(provider.byId('c1')?.prenom, 'Awa');
    });

    test('ajout : trié du plus jeune au plus âgé', () async {
      when(() => repository.fetchChildren()).thenAnswer((_) async => [older]);
      when(
        () => repository.addChild(
          prenom: any(named: 'prenom'),
          dateNaissance: any(named: 'dateNaissance'),
          sexe: any(named: 'sexe'),
          poidsNaissanceGrammes: any(named: 'poidsNaissanceGrammes'),
        ),
      ).thenAnswer((_) async => awa);

      await provider.load();
      final saved = await provider.save(
        prenom: 'Awa',
        dateNaissance: DateTime(2026, 5, 1),
      );

      expect(saved?.id, 'c1');
      expect(provider.children.map((c) => c.id), ['c1', 'c0']);
    });

    test('erreurs par champ exposées (422)', () async {
      when(
        () => repository.addChild(
          prenom: any(named: 'prenom'),
          dateNaissance: any(named: 'dateNaissance'),
          sexe: any(named: 'sexe'),
          poidsNaissanceGrammes: any(named: 'poidsNaissanceGrammes'),
        ),
      ).thenThrow(
        const ValidationException('Données invalides.', {
          'dateNaissance': 'Date dans le futur.',
        }),
      );

      final saved = await provider.save(
        prenom: 'Awa',
        dateNaissance: DateTime(2026, 5, 1),
      );

      expect(saved, isNull);
      expect(provider.fieldErrors['dateNaissance'], 'Date dans le futur.');
    });

    test('dose enregistrée : calendrier rechargé', () async {
      const done = VaccineEntryModel(
        vaccinId: 'v1',
        nom: 'BCG',
        moment: 'Naissance',
        statut: VaccineStatus.fait,
        doseId: 'd1',
      );
      when(
        () => repository.recordDose(
          childId: 'c1',
          vaccinId: 'v1',
          date: any(named: 'date'),
        ),
      ).thenAnswer((_) async {});
      when(
        () => repository.fetchCalendar('c1'),
      ).thenAnswer((_) async => [done]);

      final ok = await provider.recordDose('c1', 'v1', DateTime(2026, 5, 2));

      expect(ok, isTrue);
      expect(provider.calendarOf('c1')?.single.isDone, isTrue);
    });

    test('suppression puis reset', () async {
      when(() => repository.fetchChildren()).thenAnswer((_) async => [awa]);
      when(() => repository.deleteChild('c1')).thenAnswer((_) async {});
      await provider.load();

      expect(await provider.remove('c1'), isTrue);
      expect(provider.children, isEmpty);

      provider.reset();
      expect(provider.status, LoadStatus.initial);
    });
  });
}
