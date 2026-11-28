import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import '../../../core/utils/dates.dart';
import '../../vaccination/data/models/vaccine_entry_model.dart';
import 'models/child_model.dart';

/// Enfants de l'utilisatrice et leur calendrier vaccinal.
class EnfantRepository {
  EnfantRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Enfants, du plus jeune au plus âgé.
  Future<List<ChildModel>> fetchChildren() async {
    final response = await _apiClient.get(ApiEndpoints.enfants.list);
    return (response.data as List)
        .map((e) => ChildModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<ChildModel> addChild({
    required String prenom,
    required DateTime dateNaissance,
    ChildSex? sexe,
    int? poidsNaissanceGrammes,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.enfants.list,
      data: {
        'prenom': prenom,
        'dateNaissance': Dates.toApiDate(dateNaissance),
        'sexe': ?sexe?.api,
        'poidsNaissanceGrammes': ?poidsNaissanceGrammes,
      },
    );
    return ChildModel.fromJson(response.data as Map<String, dynamic>);
  }

  Future<ChildModel> updateChild(
    String id, {
    required String prenom,
    required DateTime dateNaissance,
    ChildSex? sexe,
    int? poidsNaissanceGrammes,
  }) async {
    final response = await _apiClient.patch(
      ApiEndpoints.enfants.byId(id),
      data: {
        'prenom': prenom,
        'dateNaissance': Dates.toApiDate(dateNaissance),
        'sexe': ?sexe?.api,
        'poidsNaissanceGrammes': ?poidsNaissanceGrammes,
      },
    );
    return ChildModel.fromJson(response.data as Map<String, dynamic>);
  }

  /// Supprime l'enfant et ses vaccinations enregistrées.
  Future<void> deleteChild(String id) =>
      _apiClient.delete(ApiEndpoints.enfants.byId(id));

  /// Calendrier vaccinal personnalisé de l'enfant (dates prévues d'après
  /// sa date de naissance).
  Future<List<VaccineEntryModel>> fetchCalendar(String childId) async {
    final response = await _apiClient.get(
      ApiEndpoints.vaccination.calendrier,
      queryParameters: {'enfant': childId},
    );
    return (response.data as List)
        .map((e) => VaccineEntryModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Enregistre une dose reçue par l'enfant.
  Future<void> recordDose({
    required String childId,
    required String vaccinId,
    required DateTime date,
  }) async {
    await _apiClient.post(
      ApiEndpoints.vaccination.records,
      data: {
        'vaccin': vaccinId,
        'enfant': childId,
        'date': Dates.toApiDate(date),
      },
    );
  }

  /// Annule une dose enregistrée par erreur.
  Future<void> deleteDose(String doseId) =>
      _apiClient.delete(ApiEndpoints.vaccination.record(doseId));
}
