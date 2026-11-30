import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import 'models/nutrition_models.dart';

/// Fiches nutrition : personnalisées pour l'utilisatrice, ou toutes celles
/// d'une période (pour parcourir).
class NutritionRepository {
  NutritionRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<NutritionForMe> fetchForMe({String langue = 'fr'}) async {
    final response = await _apiClient.get(
      ApiEndpoints.nutrition.pourMoi,
      queryParameters: {'langue': langue},
    );
    return NutritionForMe.fromJson(response.data as Map<String, dynamic>);
  }

  /// Toutes les fiches publiées d'une période (`grossesse`, `allaitement`,
  /// `enfant`).
  Future<List<NutritionFicheModel>> fetchByPeriod(
    String periode, {
    String langue = 'fr',
  }) async {
    final response = await _apiClient.get(
      ApiEndpoints.nutrition.list,
      queryParameters: {'periode': periode, 'langue': langue},
    );
    return (response.data as List)
        .map((e) => NutritionFicheModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }
}
