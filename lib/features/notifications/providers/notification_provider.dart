import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/utils/load_status.dart';
import '../data/models/notification_model.dart';
import '../data/notification_repository.dart';
import '../data/notification_sync.dart';

/// Centre de notifications : liste, compteur de non lues (cloche), et
/// synchronisation qui affiche les nouvelles sur le téléphone.
class NotificationProvider extends ChangeNotifier {
  NotificationProvider(this._repository, this._sync);

  final NotificationRepository _repository;
  final NotificationSync _sync;

  LoadStatus status = LoadStatus.initial;
  List<NotificationModel> items = const [];
  int nonLues = 0;
  String? errorMessage;

  /// Récupère les notifications et affiche les nouvelles sur le téléphone.
  /// Silencieux en cas d'erreur réseau quand une liste est déjà affichée.
  Future<void> sync() async {
    if (items.isEmpty) {
      status = LoadStatus.loading;
      notifyListeners();
    }
    try {
      final page = await _sync.run();
      items = page.items;
      nonLues = page.nonLues;
      errorMessage = null;
      status = LoadStatus.loaded;
    } on AppException catch (e) {
      errorMessage = e.message;
      if (items.isEmpty) status = LoadStatus.error;
    }
    notifyListeners();
  }

  Future<void> markRead(NotificationModel notification) async {
    if (notification.lu) return;
    items = [
      for (final n in items) n.id == notification.id ? n.markedRead() : n,
    ];
    nonLues = (nonLues - 1).clamp(0, nonLues);
    notifyListeners();
    try {
      await _repository.markRead(ids: [notification.id]);
    } on AppException {
      // Sera de nouveau « non lue » au prochain rafraîchissement : sans gravité.
    }
  }

  Future<void> markAllRead() async {
    items = [for (final n in items) n.lu ? n : n.markedRead()];
    nonLues = 0;
    notifyListeners();
    try {
      await _repository.markRead();
    } on AppException catch (e) {
      errorMessage = e.message;
      notifyListeners();
    }
  }

  void reset() {
    status = LoadStatus.initial;
    items = const [];
    nonLues = 0;
    errorMessage = null;
    notifyListeners();
  }
}
