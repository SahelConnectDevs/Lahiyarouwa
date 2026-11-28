import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import '../../../core/utils/dates.dart';
import 'models/pf_method_model.dart';
import 'models/pf_record_model.dart';

/// Planification familiale : catalogue des méthodes et méthode suivie.
class PlanningFamilialRepository {
  PlanningFamilialRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<List<PfMethodModel>> fetchMethods() async {
    final response = await _apiClient.get(ApiEndpoints.planification.methodes);
    return (response.data as List)
        .map((e) => PfMethodModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Méthode en cours avec son prochain rappel, ou null.
  Future<PfRecordModel?> fetchCurrent() async {
    final response = await _apiClient.get(ApiEndpoints.planification.maMethode);
    final data = response.data;
    return data is Map<String, dynamic> ? PfRecordModel.fromJson(data) : null;
  }

  /// Commence une méthode (la précédente est arrêtée par l'API).
  Future<PfRecordModel> start({
    required String methode,
    required DateTime dateDebut,
    String? heureRappel,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.planification.maMethode,
      data: {
        'methode': methode,
        'dateDebut': Dates.toApiDate(dateDebut),
        'heureRappel': ?heureRappel,
      },
    );
    return PfRecordModel.fromJson(response.data as Map<String, dynamic>);
  }

  /// Change l'heure du rappel quotidien (pilule).
  Future<PfRecordModel> updateReminderTime(String heureRappel) async {
    final response = await _apiClient.patch(
      ApiEndpoints.planification.maMethode,
      data: {'heureRappel': heureRappel},
    );
    return PfRecordModel.fromJson(response.data as Map<String, dynamic>);
  }

  /// Note un renouvellement : injection faite, nouvelle plaquette, implant remplacé.
  Future<PfRecordModel> renew(DateTime date) async {
    final response = await _apiClient.post(
      ApiEndpoints.planification.renouvellement,
      data: {'date': Dates.toApiDate(date)},
    );
    return PfRecordModel.fromJson(response.data as Map<String, dynamic>);
  }

  Future<PfRecordModel> stop({required DateTime date, String? raison}) async {
    final response = await _apiClient.post(
      ApiEndpoints.planification.arret,
      data: {'date': Dates.toApiDate(date), 'raison': ?raison},
    );
    return PfRecordModel.fromJson(response.data as Map<String, dynamic>);
  }

  /// Méthodes suivies, de la plus récente à la plus ancienne.
  Future<List<PfRecordModel>> fetchHistory() async {
    final response = await _apiClient.get(
      ApiEndpoints.planification.historique,
    );
    return (response.data as List)
        .map((e) => PfRecordModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }
}
