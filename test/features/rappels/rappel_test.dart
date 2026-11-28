import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/utils/load_status.dart';
import 'package:lahiyarouwa/features/rappels/data/models/reminder_model.dart';
import 'package:lahiyarouwa/features/rappels/data/rappel_repository.dart';
import 'package:lahiyarouwa/features/rappels/providers/rappel_provider.dart';
import 'package:lahiyarouwa/features/rappels/screens/rappels_page.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockRappelRepository extends Mock implements RappelRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

void main() {
  final late = ReminderModel(
    type: ReminderType.cpn,
    titre: 'CPN 2 (16-20 SA)',
    date: DateTime(2026, 10, 1),
    enRetard: true,
    ref: '2',
  );
  final soon = ReminderModel(
    type: ReminderType.vaccin,
    titre: 'Penta 1 — Awa',
    date: DateTime(2026, 12, 3),
    enRetard: false,
    ref: 'c1',
  );

  test('ReminderModel : JSON et libellé d\'échéance', () {
    final r = ReminderModel.fromJson({
      'type': 'pf',
      'titre': 'Renouvellement : Injectable',
      'date': '2026-12-01T00:00:00.000Z',
      'enRetard': false,
      'ref': 'r1',
    });
    expect(r.type, ReminderType.pf);
    expect(r.whenLabel(now: DateTime(2026, 11, 26)), 'Dans 5 jours');
    expect(late.whenLabel(), 'En retard');
  });

  test('RappelRepository passe l\'horizon', () async {
    final api = MockApiClient();
    when(
      () => api.get('/rappels', queryParameters: {'horizon': 60}),
    ).thenAnswer((_) async => ok([]));

    expect(
      await RappelRepository(api).fetchReminders(horizonJours: 60),
      isEmpty,
    );
  });

  group('RappelProvider', () {
    late MockRappelRepository repository;
    late RappelProvider provider;

    setUp(() {
      repository = MockRappelRepository();
      provider = RappelProvider(repository);
    });

    test('compte les rappels en retard', () async {
      when(
        () => repository.fetchReminders(horizonJours: 60),
      ).thenAnswer((_) async => [late, soon]);
      await provider.load();
      expect(provider.status, LoadStatus.loaded);
      expect(provider.lateCount, 1);
    });

    test('erreur réseau', () async {
      when(
        () => repository.fetchReminders(horizonJours: 60),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await provider.load();
      expect(provider.status, LoadStatus.error);
      expect(provider.errorMessage, 'Pas de connexion.');
    });
  });

  group('RappelsPage', () {
    late MockRappelRepository repository;

    Widget app() => ChangeNotifierProvider(
      create: (_) => RappelProvider(repository),
      child: const MaterialApp(home: RappelsPage()),
    );

    setUp(() => repository = MockRappelRepository());

    testWidgets('affiche les rappels en retard puis à venir', (tester) async {
      when(
        () => repository.fetchReminders(horizonJours: 60),
      ).thenAnswer((_) async => [late, soon]);

      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      expect(find.text('En retard'), findsWidgets);
      expect(find.text('À venir'), findsOneWidget);
      expect(find.text('CPN 2 (16-20 SA)'), findsOneWidget);
      expect(find.text('Penta 1 — Awa'), findsOneWidget);
    });

    testWidgets('liste vide', (tester) async {
      when(
        () => repository.fetchReminders(horizonJours: 60),
      ).thenAnswer((_) async => []);

      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      expect(find.text('Rien à prévoir'), findsOneWidget);
    });

    testWidgets('erreur : bouton Réessayer', (tester) async {
      when(
        () => repository.fetchReminders(horizonJours: 60),
      ).thenThrow(const NetworkException('Pas de connexion.'));

      await tester.pumpWidget(app());
      await tester.pumpAndSettle();

      expect(find.text('Pas de connexion.'), findsOneWidget);
      expect(find.text('Réessayer'), findsOneWidget);
    });
  });
}
