import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/features/langues/data/langue_repository.dart';
import 'package:lahiyarouwa/features/langues/data/models/app_language.dart';
import 'package:lahiyarouwa/features/langues/providers/language_provider.dart';
import 'package:lahiyarouwa/features/lecture/providers/read_aloud_provider.dart';

import '../../support/app_services.dart';

class MockApiClient extends Mock implements ApiClient {}

class MemoryLanguageStore implements LanguageStore {
  String? value;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String langue) async => value = langue;
}

void main() {
  test('LangueRepository : langues actives et choix gardé', () async {
    final api = MockApiClient();
    when(() => api.get('/assistant/langues')).thenAnswer(
      (_) async => Response(
        requestOptions: RequestOptions(path: ''),
        data: [
          {'langue': 'fr', 'libelle': 'Français', 'voix': 'fr-FR'},
          {'langue': 'ha', 'libelle': 'Hausa', 'voix': 'ha-NG', 'vitesse': 0.4},
        ],
      ),
    );
    final store = MemoryLanguageStore();
    final repository = LangueRepository(api, store: store);
    final langues = await repository.fetchLanguages();
    expect(langues.last.voix, 'ha-NG');
    expect(langues.last.vitesse, 0.4);
    await repository.saveChoice('ha');
    expect(await repository.readChoice(), 'ha');
  });

  group('LanguageProvider', () {
    test('reprend la langue choisie sur ce téléphone', () async {
      final repository = fakeLangues();
      when(() => repository.readChoice()).thenAnswer((_) async => 'ha');
      final provider = LanguageProvider(repository);
      await provider.load();
      expect(provider.current, hausa);
      expect(provider.byCode('fr').voix, 'fr-FR');
    });

    test('langue désactivée par l’équipe : retour au français', () async {
      final repository = fakeLangues(languages: const [AppLanguage.fr]);
      when(() => repository.readChoice()).thenAnswer((_) async => 'ha');
      final provider = LanguageProvider(repository);
      await provider.load();
      expect(provider.current, AppLanguage.fr);
      expect(provider.byCode('ha'), AppLanguage.fr);
    });

    test('hors ligne : le français reste disponible', () async {
      final repository = fakeLangues();
      when(
        () => repository.fetchLanguages(),
      ).thenThrow(const NetworkException());
      final provider = LanguageProvider(repository);
      await provider.load();
      expect(provider.languages, [AppLanguage.fr]);
    });

    test('le choix est enregistré', () async {
      final repository = fakeLangues();
      final provider = LanguageProvider(repository);
      await provider.load();
      await provider.setLanguage(hausa);
      verify(() => repository.saveChoice('ha')).called(1);
    });
  });

  group('ReadAloudProvider', () {
    test('un seul texte à la fois, arrêt au second toucher', () async {
      final reader = FakeReader();
      final provider = ReadAloudProvider(reader: reader, player: FakePlayer());
      expect(await provider.toggle('a', 'Texte A', AppLanguage.fr), isNull);
      expect(provider.isSpeaking('a'), isTrue);
      await provider.toggle('b', 'Texte B', hausa);
      expect(provider.isSpeaking('b'), isTrue);
      expect(reader.spoken.last, ('Texte B', 'ha-NG'));
      await provider.toggle('b', 'Texte B', hausa);
      expect(provider.speakingKey, isNull);
    });

    test('fin de lecture et voix absente', () async {
      final reader = FakeReader();
      final provider = ReadAloudProvider(reader: reader, player: FakePlayer());
      await provider.toggle('a', 'Texte', AppLanguage.fr);
      reader.done?.call();
      expect(provider.speakingKey, isNull);
      reader.available = false;
      final error = await provider.toggle('a', 'Texte', hausa);
      expect(error, contains('hausa'));
      expect(provider.speakingKey, isNull);
    });
  });
}
