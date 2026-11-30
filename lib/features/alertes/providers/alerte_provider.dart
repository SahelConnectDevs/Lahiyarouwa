import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/services/voice_recorder.dart';
import '../data/alerte_repository.dart';

/// Résultat d'un signalement.
enum SignalResult {
  /// Signalement (et message vocal éventuel) envoyés.
  sent,

  /// Signalement envoyé, mais pas le message vocal.
  sentWithoutVoice,

  /// Rien n'a pu être envoyé (voir [AlerteProvider.errorMessage]).
  failed,
}

/// Envoi d'un signalement depuis l'écran « Signaler un signe ».
class AlerteProvider extends ChangeNotifier {
  AlerteProvider(this._repository);

  final AlerteRepository _repository;

  bool isSending = false;
  String? errorMessage;

  /// Envoie le signalement, puis le message vocal s'il y en a un : le
  /// signalement part d'abord, pour qu'il arrive même si l'audio échoue.
  Future<SignalResult> signal(
    String signe, {
    String? details,
    RecordedVoice? voice,
  }) async {
    isSending = true;
    errorMessage = null;
    notifyListeners();
    try {
      final id = await _repository.signal(signe: signe, details: details);
      if (voice == null) return SignalResult.sent;
      try {
        await _repository.attachVoice(id, voice);
        return SignalResult.sent;
      } on AppException catch (e) {
        errorMessage = e.message;
        return SignalResult.sentWithoutVoice;
      }
    } on AppException catch (e) {
      errorMessage = e.message;
      return SignalResult.failed;
    } finally {
      isSending = false;
      notifyListeners();
    }
  }
}
