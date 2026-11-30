import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Lecture à haute voix des réponses de l'assistant, par le moteur de
/// synthèse vocale du téléphone (rien n'est envoyé à un service extérieur).
abstract class SpeechReader {
  /// Lit [text] avec la voix [voice] (code BCP 47, ex. « fr-FR »).
  /// Renvoie false si le téléphone n'a pas de voix pour cette langue.
  Future<bool> speak(String text, {String? voice, double rate = 0.5});

  Future<void> stop();

  /// Appelé quand la lecture se termine d'elle-même ou échoue.
  set onDone(VoidCallback? callback);
}

/// [SpeechReader] branché sur `flutter_tts` (Android, iOS, web).
class DeviceSpeechReader implements SpeechReader {
  DeviceSpeechReader() {
    // Pas de « cancel handler » : un arrêt demandé est déjà connu de
    // l'appelant, et il arriverait après le début de la lecture suivante.
    _tts.setCompletionHandler(_finished);
    _tts.setErrorHandler((_) => _finished());
  }

  final FlutterTts _tts = FlutterTts();
  VoidCallback? _onDone;

  @override
  set onDone(VoidCallback? callback) => _onDone = callback;

  void _finished() => _onDone?.call();

  @override
  Future<bool> speak(String text, {String? voice, double rate = 0.5}) async {
    try {
      if (voice != null && voice.isNotEmpty) {
        final available = await _tts.isLanguageAvailable(voice);
        // null sur certaines plateformes : on tente quand même.
        if (available == false) return false;
        await _tts.setLanguage(voice);
      }
      await _tts.setSpeechRate(rate);
      await _tts.speak(text);
      return true;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> stop() async {
    try {
      await _tts.stop();
    } catch (_) {
      // Rien à arrêter.
    }
  }
}
