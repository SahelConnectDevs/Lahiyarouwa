import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import 'models/app_language.dart';

/// Langues proposées par l'équipe (activées et réglées dans l'admin-web :
/// textes traduits, voix de lecture) et langue choisie sur ce téléphone.
class LangueRepository {
  LangueRepository(this._apiClient, {LanguageStore? store})
    : _store = store ?? const SecureLanguageStore();

  final ApiClient _apiClient;
  final LanguageStore _store;

  Future<List<AppLanguage>> fetchLanguages() async {
    final response = await _apiClient.get(ApiEndpoints.assistant.langues);
    return (response.data as List)
        .map((e) => AppLanguage.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<String?> readChoice() => _store.read();

  Future<void> saveChoice(String langue) => _store.write(langue);
}

/// Langue choisie, gardée sur le téléphone entre deux ouvertures.
abstract class LanguageStore {
  Future<String?> read();
  Future<void> write(String langue);
}

class SecureLanguageStore implements LanguageStore {
  const SecureLanguageStore([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;
  static const _key = 'app_langue';

  @override
  Future<String?> read() async {
    try {
      return await _storage.read(key: _key);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> write(String langue) async {
    try {
      await _storage.write(key: _key, value: langue);
    } catch (_) {
      // Sans stockage, la langue est redemandée à la prochaine ouverture.
    }
  }
}
