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
import 'package:lahiyarouwa/features/assistant_ia/services/speech_reader.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockAssistantRepository extends Mock implements AssistantRepository {}

/// Lecteur factice : retient ce qui a été lu, sans moteur de synthèse.
class FakeReader implements SpeechReader {
  final spoken = <(String, String?)>[];
  bool available = true;
  VoidCallback? done;

  @override
  set onDone(VoidCallback? callback) => done = callback;

  @override
  Future<bool> speak(String text, {String? voice, double rate = 0.5}) async {
    if (!available) return false;
    spoken.add((text, voice));
    return true;
  }

  @override
  Future<void> stop() async {}
}

const hausa = AssistantLanguage(
  langue: 'ha',
  libelle: 'Hausa',
  nom: 'Mai taimako',
  voix: 'ha-NG',
);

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
    when(
      () =>
          api.get('/assistant/suggestions', queryParameters: {'langue': 'ha'}),
    ).thenAnswer(
      (_) async => ok([
        {'id': 'f1', 'question': 'Q1'},
      ]),
    );
    when(
      () => api.get('/assistant/faq/f1', queryParameters: {'langue': 'fr'}),
    ).thenAnswer(
      (_) async => ok({'id': 'f1', 'question': 'Q1', 'reponse': 'R1'}),
    );
    when(() => api.get('/assistant/langues')).thenAnswer(
      (_) async => ok([
        {'langue': 'fr', 'libelle': 'Français', 'voix': 'fr-FR'},
        {'langue': 'ha', 'libelle': 'Hausa', 'voix': 'ha-NG', 'vitesse': 0.4},
      ]),
    );
    final repository = AssistantRepository(api);

    expect((await repository.ask('prix du riz')).answered, isFalse);
    verify(
      () => api.post(
        '/assistant/question',
        data: {'question': 'prix du riz', 'langue': 'fr'},
      ),
    ).called(1);
    await repository.feedback('q1', utile: true);
    expect((await repository.fetchStarters(langue: 'ha')).single.id, 'f1');
    expect((await repository.fetchFaq('f1')).reponse, 'R1');
    final langues = await repository.fetchLanguages();
    expect(langues.last.voix, 'ha-NG');
    expect(langues.last.vitesse, 0.4);
    verify(
      () => api.post('/assistant/avis', data: {'id': 'q1', 'utile': true}),
    ).called(1);
  });

  group('AssistantProvider', () {
    late MockAssistantRepository repository;
    late FakeReader reader;
    late AssistantProvider provider;

    setUp(() {
      repository = MockAssistantRepository();
      reader = FakeReader();
      provider = AssistantProvider(repository, reader: reader);
    });

    test('question puis réponse dans la conversation', () async {
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => answered);
      await provider.ask('  pilule oubliée  ');
      expect(provider.messages, hasLength(2));
      expect(provider.messages.first.text, 'pilule oubliée');
      expect(provider.messages.last.answer?.id, 'q1');
      verify(() => repository.ask('pilule oubliée', langue: 'fr')).called(1);
    });

    test(
      'changer de langue : nouvelle conversation dans cette langue',
      () async {
        when(
          () => repository.ask(any(), langue: any(named: 'langue')),
        ).thenAnswer((_) async => answered);
        when(
          () => repository.fetchStarters(langue: any(named: 'langue')),
        ).thenAnswer((_) async => const []);
        await provider.ask('pilule oubliée');
        await provider.setLanguage(hausa);
        expect(provider.messages, isEmpty);
        await provider.ask('na manta ƙwaya');
        verify(() => repository.ask('na manta ƙwaya', langue: 'ha')).called(1);
        verify(() => repository.fetchStarters(langue: 'ha')).called(1);
      },
    );

    test(
      'lecture à voix haute avec la voix de la langue, puis arrêt',
      () async {
        when(
          () => repository.fetchStarters(langue: any(named: 'langue')),
        ).thenAnswer((_) async => const []);
        await provider.setLanguage(hausa);
        const message = ChatMessage.answer(danger);
        await provider.speak(message);
        expect(provider.speakingKey, 'q2');
        expect(reader.spoken.single.$2, 'ha-NG');
        // L'alerte est lue avant le reste.
        expect(reader.spoken.single.$1, startsWith('Ce que vous décrivez'));
        await provider.speak(message);
        expect(provider.speakingKey, isNull);
      },
    );

    test('pas de voix sur le téléphone : message clair', () async {
      reader.available = false;
      await provider.speak(const ChatMessage.answer(answered));
      expect(provider.speakingKey, isNull);
      expect(provider.errorMessage, contains('pas disponible'));
    });

    test('lecture automatique des nouvelles réponses', () async {
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => answered);
      provider.toggleAutoRead();
      await provider.ask('pilule oubliée');
      expect(reader.spoken.single.$1, 'Prenez-la dès que vous y pensez.');
      reader.done?.call();
      expect(provider.speakingKey, isNull);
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
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await provider.ask('question test');
      expect(provider.errorMessage, 'Pas de connexion.');
      expect(provider.isAsking, isFalse);
    });
  });

  group('AssistantPage', () {
    late MockAssistantRepository repository;
    late FakeReader reader;

    Widget app() => ChangeNotifierProvider(
      create: (_) => AssistantProvider(repository, reader: reader),
      child: const MaterialApp(home: AssistantPage()),
    );

    setUp(() {
      repository = MockAssistantRepository();
      reader = FakeReader();
      when(
        () => repository.fetchLanguages(),
      ).thenAnswer((_) async => const [AssistantLanguage.fr, hausa]);
      when(
        () => repository.fetchStarters(langue: any(named: 'langue')),
      ).thenAnswer(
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
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => answered);
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'pilule oubliée hier');
      await tester.tap(find.byTooltip('Envoyer'));
      await tester.pumpAndSettle();
      expect(find.text('Prenez-la dès que vous y pensez.'), findsOneWidget);
      expect(find.text('Cette réponse vous aide ?'), findsOneWidget);
      expect(find.text('Quelles méthodes existent ?'), findsOneWidget);

      await tester.tap(find.text('Écouter'));
      await tester.pumpAndSettle();
      expect(reader.spoken.single.$1, 'Prenez-la dès que vous y pensez.');
      expect(find.text('Arrêter'), findsOneWidget);
    });

    testWidgets('choix de la langue dans la barre du haut', (tester) async {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Langue'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hausa').last);
      await tester.pumpAndSettle();
      expect(find.text('Mai taimako'), findsOneWidget);
      verify(() => repository.fetchStarters(langue: 'ha')).called(1);
    });

    testWidgets('signe de danger : bouton de signalement', (tester) async {
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => danger);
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
