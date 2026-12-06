import 'package:flutter/foundation.dart';

import '../../../core/services/speech_reader.dart';
import '../../../core/services/voice_recorder.dart';
import '../../langues/data/models/app_language.dart';

/// Lecture à haute voix, partagée par tous les écrans : un seul texte lu à
/// la fois, par le moteur de synthèse vocale du téléphone, ou un
/// enregistrement d'une vraie voix (explications des écrans en hausa...).
class ReadAloudProvider extends ChangeNotifier {
  ReadAloudProvider({SpeechReader? reader, VoicePlayer? player})
    : _reader = reader ?? DeviceSpeechReader(),
      _player = player ?? DeviceVoicePlayer() {
    _reader.onDone = _finished;
    _player.onDone = _finished;
  }

  final SpeechReader _reader;
  final VoicePlayer _player;

  void _finished() {
    if (_disposed || speakingKey == null) return;
    speakingKey = null;
    notifyListeners();
  }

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
    await _player.stop();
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

  /// Fait écouter l'enregistrement [url], ou l'arrête s'il est déjà lu.
  /// Renvoie false si le fichier n'a pas pu être lu (hors ligne...) :
  /// l'écran se rabat alors sur la synthèse vocale.
  Future<bool> toggleAudio(String key, String url) async {
    if (speakingKey == key) {
      await stop();
      return true;
    }
    await _reader.stop();
    await _player.stop();
    speakingKey = key;
    notifyListeners();
    try {
      await _player.playUrl(url);
      return true;
    } catch (_) {
      speakingKey = null;
      if (!_disposed) notifyListeners();
      return false;
    }
  }

  Future<void> stop() async {
    await _reader.stop();
    await _player.stop();
    if (!_disposed && speakingKey != null) {
      speakingKey = null;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _reader.onDone = null;
    _player.onDone = null;
    _reader.stop();
    _player.stop();
    super.dispose();
  }
}
