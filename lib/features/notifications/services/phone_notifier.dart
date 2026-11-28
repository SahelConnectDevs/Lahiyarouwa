import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../data/models/notification_model.dart';
import '../data/notification_sync.dart';

/// Affichage réel des notifications sur le téléphone, avec
/// flutter_local_notifications (aucun service tiers : le contenu vient de
/// notre API). Ne fait rien sur le web et sur ordinateur.
class PhoneNotifier implements PhoneDisplay {
  PhoneNotifier._();

  static final PhoneNotifier instance = PhoneNotifier._();

  final _plugin = FlutterLocalNotificationsPlugin();
  bool _ready = false;

  static bool get supported =>
      !kIsWeb && (Platform.isAndroid || Platform.isIOS);

  static const _channel = AndroidNotificationDetails(
    'lahiyarouwa_rappels',
    'Rappels et messages',
    channelDescription:
        'CPN, vaccins, planification familiale et messages de l’équipe',
    importance: Importance.high,
    priority: Priority.high,
  );

  /// [onTap] : appelé quand l'utilisatrice touche une notification.
  Future<void> init({void Function()? onTap}) async {
    if (!supported || _ready) return;
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
      onDidReceiveNotificationResponse: onTap == null ? null : (_) => onTap(),
    );
    _ready = true;
  }

  /// Demande l'autorisation d'afficher des notifications (Android 13+, iOS).
  Future<void> requestPermission() async {
    if (!supported) return;
    await init();
    await _plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >()
        ?.requestNotificationsPermission();
    await _plugin
        .resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin
        >()
        ?.requestPermissions(alert: true, badge: true, sound: true);
  }

  @override
  Future<void> show(NotificationModel notification) async {
    if (!supported) return;
    await init();
    await _plugin.show(
      // Identifiant stable dérivé de l'id : une même notification remplace l'ancienne.
      id: notification.id.hashCode & 0x7fffffff,
      title: notification.titre,
      body: notification.corps,
      notificationDetails: const NotificationDetails(
        android: _channel,
        iOS: DarwinNotificationDetails(),
      ),
    );
  }
}

/// Date de la dernière notification affichée, dans le stockage sécurisé
/// (partagé entre l'app et la tâche de fond).
class SecureLastShownStore implements LastShownStore {
  const SecureLastShownStore([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;
  static const _key = 'notifications_last_shown';

  @override
  Future<DateTime?> read() async {
    final value = await _storage.read(key: _key);
    return value == null ? null : DateTime.tryParse(value);
  }

  @override
  Future<void> write(DateTime value) =>
      _storage.write(key: _key, value: value.toUtc().toIso8601String());

  /// À la déconnexion : la prochaine session repart de zéro.
  Future<void> clear() => _storage.delete(key: _key);
}
