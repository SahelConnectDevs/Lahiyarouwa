import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:workmanager/workmanager.dart';

import '../../../core/network/api_client.dart';
import '../data/notification_repository.dart';
import '../data/notification_sync.dart';
import 'phone_notifier.dart';

/// Synchronisation en arrière-plan (Android) : toutes les ~15 minutes, même
/// app fermée, le téléphone demande à l'API s'il y a de nouvelles
/// notifications et les affiche. Sans Firebase : c'est l'app qui interroge
/// notre serveur. (Android ne garantit pas l'heure exacte : il regroupe les
/// réveils pour économiser la batterie.)
class BackgroundSync {
  BackgroundSync._();

  static const _taskName = 'lahiyarouwa-notifications';

  static bool get supported => !kIsWeb && Platform.isAndroid;

  /// À appeler une fois au démarrage de l'app.
  static Future<void> initialize() async {
    if (!supported) return;
    await Workmanager().initialize(backgroundCallbackDispatcher);
  }

  /// Démarre la synchronisation périodique (à la connexion).
  static Future<void> start() async {
    if (!supported) return;
    await Workmanager().registerPeriodicTask(
      _taskName,
      _taskName,
      frequency: const Duration(minutes: 15),
      constraints: Constraints(networkType: NetworkType.connected),
      existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
    );
  }

  /// Arrête la synchronisation (à la déconnexion).
  static Future<void> stop() async {
    if (!supported) return;
    await Workmanager().cancelByUniqueName(_taskName);
  }
}

/// Point d'entrée exécuté par Android hors de l'app (isolat séparé).
@pragma('vm:entry-point')
void backgroundCallbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    try {
      final api = ApiClient();
      // Session fermée entre-temps : rien à faire.
      if (await api.readToken() == null) return true;
      await NotificationSync(
        NotificationRepository(api),
        PhoneNotifier.instance,
        const SecureLastShownStore(),
      ).run();
      return true;
    } catch (_) {
      // Réseau indisponible, token expiré... : on réessaiera au prochain réveil.
      return true;
    }
  });
}
