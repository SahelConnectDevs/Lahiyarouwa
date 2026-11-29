import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/assistant_repository.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/models/assistant_models.dart';
import 'package:lahiyarouwa/features/assistant_ia/providers/assistant_provider.dart';
import 'package:lahiyarouwa/features/assistant_ia/screens/assistant_page.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockAssistantRepository extends Mock implements AssistantRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

const answered = AssistantAnswer(
  id: 'q1',
  answered: true,
  urgence: false,
  reponse: FaqAnswer(
    id: 'f1',
    question: 'J’ai oublié ma pilule, que faire ?',
    reponse: 'Prenez-la dès que vous y pensez.',
  ),
  suggestions: [
    FaqSuggestion(id: 'f2', question: 'Quelles méthodes existent ?'),
  ],
);

const danger = AssistantAnswer(
  id: 'q2',
  answered: false,
  urgence: true,
  messageUrgence: 'Ce que vous décrivez peut être un signe de danger.',
  message: 'Je n’ai pas encore de réponse validée.',
);

void main() {
  test('AssistantAnswer lit la réponse, l’urgence et les suggestions', () {
    final a = AssistantAnswer.fromJson({
      'id': 'q1',
      'statut': 'repondu',
      'urgence': true,
      'messageUrgence': 'Danger',
      'reponse': {'id': 'f1', 'question': 'Q', 'reponse': 'R'},
      'message': null,
      'suggestions': [
        {'id': 'f2', 'question': 'Autre'},
      ],
    });
    expect(a.answered, isTrue);
    expect(a.urgence, isTrue);
    expect(a.reponse?.reponse, 'R');
    expect(a.suggestions.single.question, 'Autre');
  });

  test('AssistantRepository : question, avis, suggestions, fiche', () async {
    final api = MockApiClient();
    when(
      () => api.post('/assistant/question', data: any(named: 'data')),
    ).thenAnswer(
      (_) async => ok({
        'id': 'q1',
        'statut': 'inconnu',
        'urgence': false,
        'reponse': null,
        'message': 'Pas de réponse',
        'suggestions': <dynamic>[],
      }),
    );
    when(
      () => api.post('/assistant/avis', data: any(named: 'data')),
    ).thenAnswer((_) async => ok(null));
    when(() => api.get('/assistant/suggestions')).thenAnswer(
      (_) async => ok([
        {'id': 'f1', 'question': 'Q1'},
      ]),
    );
    when(() => api.get('/assistant/faq/f1')).thenAnswer(
      (_) async => ok({'id': 'f1', 'question': 'Q1', 'reponse': 'R1'}),
    );
    final repository = AssistantRepository(api);

    expect((await repository.ask('prix du riz')).answered, isFalse);
    await repository.feedback('q1', utile: true);
    expect((await repository.fetchStarters()).single.id, 'f1');
    expect((await repository.fetchFaq('f1')).reponse, 'R1');
    verify(
      () => api.post('/assistant/avis', data: {'id': 'q1', 'utile': true}),
    ).called(1);
  });

  group('AssistantProvider', () {
    late MockAssistantRepository repository;
    late AssistantProvider provider;

    setUp(() {
      repository = MockAssistantRepository();
      provider = AssistantProvider(repository);
    });

    test('question puis réponse dans la conversation', () async {
      when(() => repository.ask(any())).thenAnswer((_) async => answered);
      await provider.ask('  pilule oubliée  ');
      expect(provider.messages, hasLength(2));
      expect(provider.messages.first.text, 'pilule oubliée');
      expect(provider.messages.last.answer?.id, 'q1');
      verify(() => repository.ask('pilule oubliée')).called(1);
    });

    test('ignore une question trop courte', () async {
      await provider.ask('a');
      expect(provider.messages, isEmpty);
      verifyNever(() => repository.ask(any()));
    });

    test('un seul avis par réponse', () async {
      when(
        () => repository.feedback(any(), utile: any(named: 'utile')),
      ).thenAnswer((_) async {});
      await provider.rate(answered, utile: true);
      await provider.rate(answered, utile: false);
      expect(provider.feedbackGiven['q1'], isTrue);
      verify(() => repository.feedback('q1', utile: true)).called(1);
    });

    test('erreur réseau exposée', () async {
      when(
        () => repository.ask(any()),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await provider.ask('question test');
      expect(provider.errorMessage, 'Pas de connexion.');
      expect(provider.isAsking, isFalse);
    });
  });

  group('AssistantPage', () {
    late MockAssistantRepository repository;

    Widget app() => ChangeNotifierProvider(
      create: (_) => AssistantProvider(repository),
      child: const MaterialApp(home: AssistantPage()),
    );

    setUp(() {
      repository = MockAssistantRepository();
      when(() => repository.fetchStarters()).thenAnswer(
        (_) async => const [
          FaqSuggestion(id: 'f1', question: 'Combien de CPN ?'),
        ],
      );
    });

    testWidgets('questions fréquentes à l’ouverture', (tester) async {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      expect(find.text('Combien de CPN ?'), findsOneWidget);
      expect(
        find.textContaining('validés par des professionnels'),
        findsOneWidget,
      );
    });

    testWidgets('réponse validée avec avis', (tester) async {
      when(() => repository.ask(any())).thenAnswer((_) async => answered);
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'pilule oubliée hier');
      await tester.tap(find.byTooltip('Envoyer'));
      await tester.pumpAndSettle();
      expect(find.text('Prenez-la dès que vous y pensez.'), findsOneWidget);
      expect(find.text('Cette réponse vous aide ?'), findsOneWidget);
      expect(find.text('Quelles méthodes existent ?'), findsOneWidget);
    });

    testWidgets('signe de danger : bouton de signalement', (tester) async {
      when(() => repository.ask(any())).thenAnswer((_) async => danger);
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'je saigne beaucoup');
      await tester.tap(find.byTooltip('Envoyer'));
      await tester.pumpAndSettle();
      expect(find.textContaining('signe de danger'), findsOneWidget);
      expect(find.text('Signaler ce signe à mon agent'), findsOneWidget);
    });
  });
}
