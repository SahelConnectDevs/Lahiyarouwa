import '../../../core/network/api_client.dart';
import '../../../core/services/voice_recorder.dart';
import '../../../core/network/endpoints.dart';

/// Signalement d'un signe inquiétant (transmis à l'équipe et à l'agent
/// communautaire de l'utilisatrice).
class AlerteRepository {
  AlerteRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Libellés acceptés par l'API (`ALERT_SIGNS` dans
  /// `backend/src/models/Alert.ts`) : à garder identiques.
  static const signes = [
    'Saignement vaginal',
    'Forte fièvre',
    'Maux de tête sévères',
    'Vision trouble',
    'Douleur abdominale intense',
    'Absence de mouvements du bébé',
    'Perte de liquide',
    'Convulsions',
    'Autre signe',
  ];

  /// Enregistre le signalement et renvoie l'identifiant de l'alerte.
  Future<String> signal({required String signe, String? details}) async {
    final response = await _apiClient.post(
      ApiEndpoints.alertes.list,
      data: {
        'signe': signe,
        if (details != null && details.trim().isNotEmpty)
          'details': details.trim(),
      },
    );
    return (response.data as Map<String, dynamic>)['id'].toString();
  }

  /// Joint un message vocal (enregistré à la place du texte) à l'alerte.
  Future<void> attachVoice(String alertId, RecordedVoice voice) async {
    await _apiClient.postBytes(
      ApiEndpoints.alertes.vocal(alertId),
      voice.bytes,
      contentType: voice.mimeType,
      queryParameters: {'duree': voice.seconds},
    );
  }
}
