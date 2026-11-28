import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/utils/load_status.dart';
import '../data/models/reminder_model.dart';
import '../data/rappel_repository.dart';

/// Rappels affichés sur l'accueil et dans l'écran « Mes rappels ».
class RappelProvider extends ChangeNotifier {
  RappelProvider(this._repository);

  final RappelRepository _repository;

  /// Fenêtre affichée : 60 jours couvre la prochaine CPN et les vaccins
  /// des deux prochains mois.
  static const horizonJours = 60;

  LoadStatus status = LoadStatus.initial;
  List<ReminderModel> reminders = const [];
  String? errorMessage;

  int get lateCount => reminders.where((r) => r.enRetard).length;

  Future<void> load() async {
    status = LoadStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      reminders = await _repository.fetchReminders(horizonJours: horizonJours);
      status = LoadStatus.loaded;
    } on AppException catch (e) {
      errorMessage = e.message;
      status = LoadStatus.error;
    }
    notifyListeners();
  }

  void reset() {
    status = LoadStatus.initial;
    reminders = const [];
    errorMessage = null;
    notifyListeners();
  }
}
