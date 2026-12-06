import '../../../core/constants/api_constants.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';

/// Explication d'un écran : le texte et sa langue (voix de synthèse), et
/// l'adresse de l'enregistrement d'une vraie voix à écouter à la place, s'il
/// y en a un (hausa, zarma : les téléphones les lisent mal).
typedef TabGuideText = ({String texte, String langue, String? audio});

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
          audio: switch (e['audio']) {
            {'url': final String url} => '${ApiConstants.baseUrl}$url',
            _ => null,
          },
        ),
    };
  }
}
