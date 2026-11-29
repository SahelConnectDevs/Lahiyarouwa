import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import 'models/assistant_models.dart';

/// Assistant santé : réponses validées retrouvées par l'API (modèle local
/// sur le VPS, aucun service tiers).
class AssistantRepository {
  AssistantRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<AssistantAnswer> ask(String question) async {
    final response = await _apiClient.post(
      ApiEndpoints.assistant.question,
      data: {'question': question},
    );
    return AssistantAnswer.fromJson(response.data as Map<String, dynamic>);
  }

  /// Avis sur une réponse (une seule fois par question).
  Future<void> feedback(String questionId, {required bool utile}) async {
    await _apiClient.post(
      ApiEndpoints.assistant.avis,
      data: {'id': questionId, 'utile': utile},
    );
  }

  Future<List<FaqSuggestion>> fetchStarters() async {
    final response = await _apiClient.get(ApiEndpoints.assistant.suggestions);
    return (response.data as List)
        .map((e) => FaqSuggestion.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Une question-réponse touchée dans les suggestions.
  Future<FaqAnswer> fetchFaq(String id) async {
    final response = await _apiClient.get(ApiEndpoints.assistant.faq(id));
    return FaqAnswer.fromJson(response.data as Map<String, dynamic>);
  }
}
