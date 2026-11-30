import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import '../../../core/services/voice_recorder.dart';
import 'models/assistant_models.dart';

/// Assistant santé : réponses validées retrouvées par l'API (modèle local
/// sur le VPS, aucun service tiers).
class AssistantRepository {
  AssistantRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<AssistantAnswer> ask(String question, {String langue = 'fr'}) async {
    final response = await _apiClient.post(
      ApiEndpoints.assistant.question,
      data: {'question': question, 'langue': langue},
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

  Future<List<FaqSuggestion>> fetchStarters({String langue = 'fr'}) async {
    final response = await _apiClient.get(
      ApiEndpoints.assistant.suggestions,
      queryParameters: {'langue': langue},
    );
    return (response.data as List)
        .map((e) => FaqSuggestion.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Une question-réponse touchée dans les suggestions.
  Future<FaqAnswer> fetchFaq(String id, {String langue = 'fr'}) async {
    final response = await _apiClient.get(
      ApiEndpoints.assistant.faq(id),
      queryParameters: {'langue': langue},
    );
    return FaqAnswer.fromJson(response.data as Map<String, dynamic>);
  }

  /// Message vocal pour l'agent (l'assistant ne l'écoute pas : il le
  /// transmet). Renvoie le message de confirmation à afficher.
  Future<String> sendVoice(RecordedVoice voice, {String langue = 'fr'}) async {
    final response = await _apiClient.postBytes(
      ApiEndpoints.assistant.vocal,
      voice.bytes,
      contentType: voice.mimeType,
      queryParameters: {'duree': voice.seconds, 'langue': langue},
    );
    return (response.data as Map<String, dynamic>)['message'] as String;
  }
}
