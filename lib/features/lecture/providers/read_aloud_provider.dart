import 'package:flutter/foundation.dart';

import '../../../core/services/speech_reader.dart';
import '../../langues/data/models/app_language.dart';

/// Lecture à haute voix, partagée par tous les écrans : un seul texte lu à
/// la fois, par le moteur de synthèse vocale du téléphone.
class ReadAloudProvider extends ChangeNotifier {
  ReadAloudProvider({SpeechReader? reader})
    : _reader = reader ?? DeviceSpeechReader() {
    _reader.onDone = () {
      if (_disposed || speakingKey == null) return;
      speakingKey = null;
      notifyListeners();
    };
  }

  final SpeechReader _reader;
  bool _disposed = false;

  /// Texte en cours de lecture (identifiant choisi par l'écran), ou null.
  String? speakingKey;

  bool isSpeaking(String key) => speakingKey == key;

  /// Lit [text] avec la voix de [language], ou l'arrête s'il est déjà lu.
  /// Renvoie un message d'erreur à afficher, ou null.
  Future<String?> toggle(String key, String text, AppLanguage language) async {
    if (speakingKey == key) {
      await stop();
      return null;
    }
    await _reader.stop();
    speakingKey = key;
    notifyListeners();
    final ok = await _reader.speak(
      text,
      voice: language.voix,
      rate: language.vitesse,
    );
    if (ok) return null;
    speakingKey = null;
    if (!_disposed) notifyListeners();
    return 'La lecture à haute voix en ${language.libelle.toLowerCase()} '
        'n’est pas disponible sur ce téléphone.';
  }

  Future<void> stop() async {
    await _reader.stop();
    if (!_disposed && speakingKey != null) {
      speakingKey = null;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _reader.onDone = null;
    _reader.stop();
    super.dispose();
  }
}
