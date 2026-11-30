import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../support/app_services.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/utils/load_status.dart';
import 'package:lahiyarouwa/features/notifications/data/models/notification_model.dart';
import 'package:lahiyarouwa/features/notifications/data/notification_repository.dart';
import 'package:lahiyarouwa/features/notifications/data/notification_sync.dart';
import 'package:lahiyarouwa/features/notifications/providers/notification_provider.dart';
import 'package:lahiyarouwa/features/notifications/screens/notifications_page.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockNotificationRepository extends Mock
    implements NotificationRepository {}

/// Affichage factice : garde les notifications « montrées » sur le téléphone.
class FakeDisplay implements PhoneDisplay {
  final shown = <String>[];

  @override
  Future<void> show(NotificationModel notification) async =>
      shown.add(notification.titre);
}

class MemoryStore implements LastShownStore {
  MemoryStore([this.value]);

  DateTime? value;

  @override
  Future<DateTime?> read() async => value;

  @override
  Future<void> write(DateTime v) async => value = v;
}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

NotificationModel notif(
  String id,
  DateTime date, {
  bool lu = false,
  String type = 'rappel',
}) => NotificationModel(
  id: id,
  type: type,
  titre: 'Notification $id',
  corps: 'Texte $id',
  date: date,
  lu: lu,
);

void main() {
  final now = DateTime(2026, 11, 28, 12);

  test('NotificationModel lit le lien vers l’écran', () {
    final n = NotificationModel.fromJson({
      'id': 'n1',
      'type': 'rappel',
      'titre': 'Vaccins en retard',
      'corps': '2 vaccins',
      'date': '2026-11-28T07:00:00.000Z',
      'lu': false,
      'lien': {'ecran': 'enfant', 'ref': 'c1'},
    });
    expect(n.ecran, 'enfant');
    expect(n.ref, 'c1');
    expect(n.markedRead().lu, isTrue);
  });

  test('NotificationRepository : liste et lecture', () async {
    final api = MockApiClient();
    when(() => api.get('/notifications')).thenAnswer(
      (_) async => ok({
        'items': [
          {
            'id': 'n1',
            'type': 'message',
            'titre': 'A',
            'corps': 'a',
            'date': '2026-11-28T07:00:00.000Z',
            'lu': false,
          },
        ],
        'nonLues': 1,
      }),
    );
    when(
      () => api.post('/notifications/lues', data: any(named: 'data')),
    ).thenAnswer((_) async => ok({'marquees': 1}));
    final repository = NotificationRepository(api);

    final page = await repository.fetch();
    expect(page.nonLues, 1);
    await repository.markRead(ids: ['n1']);
    await repository.markRead();
    verify(
      () => api.post(
        '/notifications/lues',
        data: {
          'ids': ['n1'],
        },
      ),
    ).called(1);
    verify(
      () => api.post('/notifications/lues', data: <String, dynamic>{}),
    ).called(1);
  });

  group('NotificationSync', () {
    late MockNotificationRepository repository;
    late FakeDisplay display;

    setUp(() {
      repository = MockNotificationRepository();
      display = FakeDisplay();
    });

    test(
      'n’affiche que les non lues plus récentes que la dernière affichée',
      () async {
        final store = MemoryStore(now.subtract(const Duration(hours: 1)));
        when(() => repository.fetch()).thenAnswer(
          (_) async => NotificationPage(
            items: [
              notif('nouvelle', now.subtract(const Duration(minutes: 5))),
              notif(
                'deja-lue',
                now.subtract(const Duration(minutes: 4)),
                lu: true,
              ),
              notif('ancienne', now.subtract(const Duration(hours: 3))),
            ],
            nonLues: 2,
          ),
        );

        await NotificationSync(repository, display, store).run(now: now);

        expect(display.shown, ['Notification nouvelle']);
        expect(store.value, now.subtract(const Duration(minutes: 4)));
      },
    );

    test('jamais deux fois : un second passage n’affiche rien', () async {
      final store = MemoryStore();
      when(() => repository.fetch()).thenAnswer(
        (_) async => NotificationPage(
          items: [notif('a', now.subtract(const Duration(minutes: 1)))],
          nonLues: 1,
        ),
      );
      final sync = NotificationSync(repository, display, store);
      await sync.run(now: now);
      await sync.run(now: now);
      expect(display.shown, ['Notification a']);
    });

    test(
      'première synchronisation : 24 h au plus, 3 notifications au plus',
      () async {
        when(() => repository.fetch()).thenAnswer(
          (_) async => NotificationPage(
            items: [
              for (var i = 1; i <= 5; i++)
                notif('$i', now.subtract(Duration(minutes: i))),
              notif('vieille', now.subtract(const Duration(days: 3))),
            ],
            nonLues: 6,
          ),
        );
        await NotificationSync(
          repository,
          display,
          MemoryStore(),
        ).run(now: now);
        // Les 3 plus récentes, dans l'ordre chronologique.
        expect(display.shown, [
          'Notification 3',
          'Notification 2',
          'Notification 1',
        ]);
      },
    );
  });

  group('NotificationProvider', () {
    late MockNotificationRepository repository;
    late NotificationProvider provider;

    setUp(() {
      repository = MockNotificationRepository();
      provider = NotificationProvider(
        repository,
        NotificationSync(repository, FakeDisplay(), MemoryStore()),
      );
    });

    test('compteur de non lues et lecture d’une notification', () async {
      final n = notif('a', now);
      when(
        () => repository.fetch(),
      ).thenAnswer((_) async => NotificationPage(items: [n], nonLues: 1));
      when(
        () => repository.markRead(ids: any(named: 'ids')),
      ).thenAnswer((_) async {});

      await provider.sync();
      expect(provider.nonLues, 1);
      await provider.markRead(provider.items.single);
      expect(provider.nonLues, 0);
      expect(provider.items.single.lu, isTrue);
      verify(() => repository.markRead(ids: ['a'])).called(1);
    });

    test('erreur réseau sans liste : status error', () async {
      when(
        () => repository.fetch(),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await provider.sync();
      expect(provider.status, LoadStatus.error);
    });
  });

  group('NotificationsPage', () {
    late MockNotificationRepository repository;

    Widget app() => withAppServices(
      const MaterialApp(home: NotificationsPage()),
      providers: [
        ChangeNotifierProvider(
          create: (_) => NotificationProvider(
            repository,
            NotificationSync(repository, FakeDisplay(), MemoryStore()),
          ),
        ),
      ],
    );

    setUp(() => repository = MockNotificationRepository());

    testWidgets('liste et « Tout lire »', (tester) async {
      when(() => repository.fetch()).thenAnswer(
        (_) async => NotificationPage(
          items: [notif('a', DateTime.now(), type: 'message')],
          nonLues: 1,
        ),
      );
      when(
        () => repository.markRead(ids: any(named: 'ids')),
      ).thenAnswer((_) async {});

      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Notification a'), findsOneWidget);
      expect(find.text('Tout lire'), findsOneWidget);

      await tester.tap(find.text('Tout lire'));
      await tester.pumpAndSettle();
      expect(find.text('Tout lire'), findsNothing);
    });

    testWidgets('vide', (tester) async {
      when(
        () => repository.fetch(),
      ).thenAnswer((_) async => const NotificationPage(items: [], nonLues: 0));
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Aucune notification'), findsOneWidget);
    });

    testWidgets('erreur : Réessayer', (tester) async {
      when(
        () => repository.fetch(),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Réessayer'), findsOneWidget);
    });
  });
}
