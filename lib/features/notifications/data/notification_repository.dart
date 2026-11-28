import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import 'models/notification_model.dart';

/// Notifications de l'utilisatrice, servies par l'API (sans Firebase).
class NotificationRepository {
  NotificationRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Les 50 plus récentes et le nombre de non lues.
  Future<NotificationPage> fetch() async {
    final response = await _apiClient.get(ApiEndpoints.notifications.list);
    final data = response.data as Map<String, dynamic>;
    return NotificationPage(
      items: (data['items'] as List)
          .map((e) => NotificationModel.fromJson(e as Map<String, dynamic>))
          .toList(),
      nonLues: (data['nonLues'] as num).toInt(),
    );
  }

  /// Marque comme lues les notifications [ids], ou toutes si null.
  Future<void> markRead({List<String>? ids}) async {
    await _apiClient.post(ApiEndpoints.notifications.lues, data: {'ids': ?ids});
  }
}
