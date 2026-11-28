import 'models/notification_model.dart';
import 'notification_repository.dart';

/// Affiche une notification sur le téléphone (implémentation réelle :
/// `PhoneNotifier`, dans `services/phone_notifier.dart`). Abstraite pour
/// que la logique de synchronisation soit testable sans plugin.
abstract class PhoneDisplay {
  Future<void> show(NotificationModel notification);
}

/// Mémorise la date de la dernière notification déjà affichée, pour ne
/// jamais afficher deux fois la même (entre l'app et la tâche de fond).
abstract class LastShownStore {
  Future<DateTime?> read();
  Future<void> write(DateTime value);
}

/// Récupère les notifications et affiche sur le téléphone celles qui sont
/// nouvelles. Partagé par l'app ouverte (`NotificationProvider`) et la tâche
/// de fond Android (`background_sync.dart`).
class NotificationSync {
  NotificationSync(this._repository, this._display, this._store);

  final NotificationRepository _repository;
  final PhoneDisplay _display;
  final LastShownStore _store;

  /// À la première synchronisation (installation, nouvelle session), on
  /// n'affiche que les notifications non lues des dernières 24 h.
  static const firstSyncWindow = Duration(hours: 24);

  /// Au plus autant de notifications affichées d'un coup.
  static const maxShown = 3;

  /// Renvoie la page récupérée ; affiche les non lues plus récentes que la
  /// dernière déjà affichée.
  Future<NotificationPage> run({DateTime? now}) async {
    final page = await _repository.fetch();
    final last =
        await _store.read() ??
        (now ?? DateTime.now()).subtract(firstSyncWindow);
    final fresh =
        page.items.where((n) => !n.lu && n.date.isAfter(last)).toList()
          ..sort((a, b) => a.date.compareTo(b.date));
    for (final n in fresh.reversed.take(maxShown).toList().reversed) {
      await _display.show(n);
    }
    if (page.items.isNotEmpty) {
      final newest = page.items
          .map((n) => n.date)
          .reduce((a, b) => a.isAfter(b) ? a : b);
      if (newest.isAfter(last)) await _store.write(newest);
    }
    return page;
  }
}
