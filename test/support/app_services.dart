import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';
import 'package:provider/single_child_widget.dart';

import 'package:lahiyarouwa/core/services/speech_reader.dart';
import 'package:lahiyarouwa/core/services/voice_recorder.dart';
import 'package:lahiyarouwa/features/langues/data/langue_repository.dart';
import 'package:lahiyarouwa/features/langues/data/models/app_language.dart';
import 'package:lahiyarouwa/features/langues/providers/language_provider.dart';
import 'package:lahiyarouwa/features/lecture/data/tab_guide_repository.dart';
import 'package:lahiyarouwa/features/lecture/providers/read_aloud_provider.dart';
import 'package:lahiyarouwa/features/lecture/providers/tab_guide_provider.dart';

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

/// Micro factice : chaque enregistrement dure 5 s.
class FakeRecorder implements VoiceRecorder {
  bool allowed = true;
  bool recording = false;

  static final voice = RecordedVoice(
    path: '/tmp/vocal.m4a',
    duration: const Duration(seconds: 5),
    bytes: Uint8List.fromList(List.filled(32, 1)),
  );

  @override
  Future<bool> requestPermission() async => allowed;

  @override
  Future<void> start() async => recording = true;

  @override
  Future<RecordedVoice?> stop() async {
    recording = false;
    return voice;
  }

  @override
  Future<void> cancel() async => recording = false;
}

class FakePlayer implements VoicePlayer {
  final played = <String>[];

  @override
  set onDone(VoidCallback? callback) {}

  @override
  Future<void> play(String path) async => played.add(path);

  /// Faux échec de lecture en ligne (réseau...).
  bool failUrl = false;

  @override
  Future<void> playUrl(String url) async {
    if (failUrl) throw Exception('lecture impossible');
    played.add(url);
  }

  @override
  Future<void> stop() async {}
}

class MockLangueRepository extends Mock implements LangueRepository {}

class MockTabGuideRepository extends Mock implements TabGuideRepository {}

const hausa = AppLanguage(
  langue: 'ha',
  libelle: 'Hausa',
  nom: 'Mai taimako',
  voix: 'ha-NG',
);

/// Dépôt de langues factice : français et hausa actifs, rien d'enregistré.
MockLangueRepository fakeLangues({
  List<AppLanguage> languages = const [AppLanguage.fr, hausa],
}) {
  final repository = MockLangueRepository();
  when(() => repository.fetchLanguages()).thenAnswer((_) async => languages);
  when(() => repository.readChoice()).thenAnswer((_) async => null);
  when(() => repository.saveChoice(any())).thenAnswer((_) async {});
  return repository;
}

/// Services partagés de l'app (langue, lecture, micro), remplacés par des
/// faux, pour les tests d'écran.
List<SingleChildWidget> appServices({
  FakeReader? reader,
  FakeRecorder? recorder,
  FakePlayer? player,
  LangueRepository? langues,
  ReadAloudProvider? readAloud,
  TabGuideProvider? guides,
}) => [
  Provider<VoiceRecorder>.value(value: recorder ?? FakeRecorder()),
  Provider<VoicePlayer>.value(value: player ?? FakePlayer()),
  ChangeNotifierProvider<ReadAloudProvider>(
    create: (_) =>
        readAloud ??
        ReadAloudProvider(
          reader: reader ?? FakeReader(),
          player: player ?? FakePlayer(),
        ),
  ),
  ChangeNotifierProvider<LanguageProvider>(
    create: (_) => LanguageProvider(langues ?? fakeLangues()),
  ),
  // Explications des écrans non chargées : copie française intégrée.
  ChangeNotifierProvider<TabGuideProvider>(
    create: (_) => guides ?? TabGuideProvider(MockTabGuideRepository()),
  ),
];

/// Enveloppe [child] avec [appServices] et des providers propres au test.
Widget withAppServices(
  Widget child, {
  List<SingleChildWidget> providers = const [],
  FakeReader? reader,
  FakeRecorder? recorder,
  LangueRepository? langues,
  TabGuideProvider? guides,
}) => MultiProvider(
  providers: [
    ...appServices(
      reader: reader,
      recorder: recorder,
      langues: langues,
      guides: guides,
    ),
    ...providers,
  ],
  child: child,
);
