import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';

/// Explication d'un écran, et la langue dans laquelle elle est écrite (voix).
typedef TabGuideText = ({String texte, String langue});

/// Explications lues par le haut-parleur de chaque écran (contenu public,
/// traduit depuis l'admin-web).
class TabGuideRepository {
  TabGuideRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Une explication par écran (`accueil`, `cpn`...) dans [langue] si elle
  /// est traduite, sinon en français.
  Future<Map<String, TabGuideText>> fetch(String langue) async {
    final response = await _apiClient.get(
      ApiEndpoints.guides.list,
      queryParameters: {'langue': langue},
    );
    return {
      for (final e in (response.data as List).cast<Map<String, dynamic>>())
        e['onglet'] as String: (
          texte: e['texte'] as String,
          langue: e['langue'] as String? ?? 'fr',
        ),
    };
  }
}
