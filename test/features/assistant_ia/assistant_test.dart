import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/core/services/voice_recorder.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/assistant_repository.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/models/assistant_models.dart';
import 'package:lahiyarouwa/features/assistant_ia/providers/assistant_provider.dart';
import 'package:lahiyarouwa/features/assistant_ia/screens/assistant_page.dart';
import 'package:lahiyarouwa/features/lecture/providers/read_aloud_provider.dart';

import '../../support/app_services.dart';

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
  setUpAll(() => registerFallbackValue(FakeRecorder.voice));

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

  test(
    'AssistantRepository : question, avis, suggestions, fiche, vocal',
    () async {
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
        () => api.get(
          '/assistant/suggestions',
          queryParameters: {'langue': 'ha'},
        ),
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
      when(
        () => api.postBytes(
          '/assistant/vocal',
          any(),
          contentType: any(named: 'contentType'),
          queryParameters: any(named: 'queryParameters'),
        ),
      ).thenAnswer((_) async => ok({'id': 'v1', 'message': 'Envoyé'}));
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
      expect(
        await repository.sendVoice(FakeRecorder.voice, langue: 'ha'),
        'Envoyé',
      );
      verify(
        () => api.postBytes(
          '/assistant/vocal',
          FakeRecorder.voice.bytes,
          contentType: 'audio/mp4',
          queryParameters: {'duree': 5, 'langue': 'ha'},
        ),
      ).called(1);
    },
  );

  group('AssistantProvider', () {
    late MockAssistantRepository repository;
    late FakeReader reader;
    late AssistantProvider provider;

    setUp(() {
      repository = MockAssistantRepository();
      reader = FakeReader();
      provider = AssistantProvider(
        repository,
        readAloud: ReadAloudProvider(reader: reader, player: FakePlayer()),
      );
      when(
        () => repository.fetchStarters(langue: any(named: 'langue')),
      ).thenAnswer((_) async => const []);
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

    test('ignore une question trop courte', () async {
      await provider.ask('a');
      expect(provider.messages, isEmpty);
      verifyNever(() => repository.ask(any(), langue: any(named: 'langue')));
    });

    test('langue de l’app : nouvelle conversation dans cette langue', () async {
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => answered);
      await provider.ask('pilule oubliée');
      await provider.useLanguage(hausa);
      expect(provider.messages, isEmpty);
      await provider.ask('na manta ƙwaya');
      verify(() => repository.ask('na manta ƙwaya', langue: 'ha')).called(1);
      verify(() => repository.fetchStarters(langue: 'ha')).called(1);
    });

    test('lecture avec la voix de la langue, puis arrêt', () async {
      await provider.useLanguage(hausa);
      const message = ChatMessage.answer(danger);
      await provider.speak(message);
      expect(provider.isSpeaking(message), isTrue);
      expect(reader.spoken.single.$2, 'ha-NG');
      // L'alerte est lue avant le reste.
      expect(reader.spoken.single.$1, startsWith('Ce que vous décrivez'));
      await provider.speak(message);
      expect(provider.isSpeaking(message), isFalse);
    });

    test('pas de voix sur le téléphone : message clair', () async {
      reader.available = false;
      await provider.speak(const ChatMessage.answer(answered));
      expect(provider.errorMessage, contains('pas disponible'));
    });

    test('lecture automatique des nouvelles réponses', () async {
      when(
        () => repository.ask(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => answered);
      provider.toggleAutoRead();
      await provider.ask('pilule oubliée');
      expect(reader.spoken.single.$1, 'Prenez-la dès que vous y pensez.');
    });

    test('message vocal pour l’agent, puis la confirmation', () async {
      when(
        () => repository.sendVoice(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => 'Envoyé à votre agent.');
      expect(await provider.sendVoice(FakeRecorder.voice), isTrue);
      expect(provider.messages.first.voice, const Duration(seconds: 5));
      expect(provider.messages.last.info, 'Envoyé à votre agent.');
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

    Widget app() => withAppServices(
      const MaterialApp(home: AssistantPage()),
      reader: reader,
      providers: [
        ChangeNotifierProvider(
          create: (context) => AssistantProvider(
            repository,
            readAloud: context.read<ReadAloudProvider>(),
          ),
        ),
      ],
    );

    setUp(() {
      repository = MockAssistantRepository();
      reader = FakeReader();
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

    testWidgets('réponse validée, avis et lecture', (tester) async {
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

      await tester.tap(find.text('Écouter'));
      await tester.pumpAndSettle();
      expect(reader.spoken.single.$1, 'Prenez-la dès que vous y pensez.');
      expect(find.text('Arrêter'), findsOneWidget);
    });

    testWidgets('changer de langue dans la barre du haut', (tester) async {
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Langue'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Hausa').last);
      await tester.pumpAndSettle();
      expect(find.text('Mai taimako'), findsOneWidget);
      verify(() => repository.fetchStarters(langue: 'ha')).called(1);
    });

    testWidgets('message vocal pour l’agent depuis le micro', (tester) async {
      when(
        () => repository.sendVoice(any(), langue: any(named: 'langue')),
      ).thenAnswer((_) async => 'Envoyé à votre agent.');
      await tester.pumpWidget(app());
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Message vocal pour mon agent'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Enregistrer un message vocal'));
      await tester.pump();
      await tester.tap(find.text('Arrêter'));
      await tester.pumpAndSettle();
      expect(find.text('Message vocal · 0:05'), findsOneWidget);
      await tester.tap(find.text('Envoyer à mon agent'));
      await tester.pumpAndSettle();
      expect(find.text('Envoyé à votre agent.'), findsOneWidget);
      verify(
        () => repository.sendVoice(any<RecordedVoice>(), langue: 'fr'),
      ).called(1);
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
