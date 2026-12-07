import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Thème choisi sur ce téléphone : `clair`, `sombre` ou `systeme`.
///
/// Gardé avec `flutter_secure_storage`, comme la langue, pour ne pas ajouter
/// une autre dépendance de stockage. Aucun appel à l'API.
class ThemeRepository {
  ThemeRepository({ThemeStore? store})
    : _store = store ?? const SecureThemeStore();

  final ThemeStore _store;

  Future<String?> readChoice() => _store.read();

  Future<void> saveChoice(String choice) => _store.write(choice);
}

/// Stockage du thème choisi (remplacé dans les tests).
abstract class ThemeStore {
  Future<String?> read();
  Future<void> write(String choice);
}

class SecureThemeStore implements ThemeStore {
  const SecureThemeStore([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;
  static const _key = 'app_theme';

  @override
  Future<String?> read() async {
    try {
      return await _storage.read(key: _key);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> write(String choice) async {
    try {
      await _storage.write(key: _key, value: choice);
    } catch (_) {
      // Sans stockage, le thème revient à « Système » à la prochaine ouverture.
    }
  }
}
