import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import 'models/reminder_model.dart';

/// Rappels de l'utilisatrice, calculés par l'API.
class RappelRepository {
  RappelRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Rappels en retard ou à échéance dans les [horizonJours] jours (1 à
  /// 365), du plus urgent au moins urgent.
  Future<List<ReminderModel>> fetchReminders({int horizonJours = 30}) async {
    final response = await _apiClient.get(
      ApiEndpoints.rappels.list,
      queryParameters: {'horizon': horizonJours},
    );
    return (response.data as List)
        .map((e) => ReminderModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }
}
