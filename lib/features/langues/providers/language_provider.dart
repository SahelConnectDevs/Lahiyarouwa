import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../data/langue_repository.dart';
import '../data/models/app_language.dart';

/// Langue de l'app pour les contenus (conseils, fiches, assistant) et la
/// lecture à haute voix. L'interface reste en français : seuls les contenus
/// traduits par l'équipe changent de langue.
class LanguageProvider extends ChangeNotifier {
  LanguageProvider(this._repository);

  final LangueRepository _repository;

  /// Langues activées par l'équipe (au moins le français).
  List<AppLanguage> languages = const [AppLanguage.fr];
  AppLanguage current = AppLanguage.fr;
  bool _loaded = false;

  /// Langue choisie sur ce téléphone, puis la liste des langues activées.
  Future<void> load() async {
    if (_loaded) return;
    final saved = await _repository.readChoice();
    try {
      final list = await _repository.fetchLanguages();
      if (list.isNotEmpty) languages = list;
      _loaded = true;
    } on AppException {
      // Hors ligne : le français reste disponible, on réessaiera.
    }
    current = languages.firstWhere(
      (l) => l.langue == (saved ?? current.langue),
      orElse: () => AppLanguage.fr,
    );
    notifyListeners();
  }

  /// Redemande la liste des langues activées (l'équipe peut en activer une
  /// pendant que l'app est ouverte). Garde la langue choisie si elle l'est
  /// toujours, sinon revient au français.
  Future<void> refresh() async {
    if (!_loaded) return load();
    try {
      final list = await _repository.fetchLanguages();
      if (list.isEmpty) return;
      languages = list;
      current = languages.firstWhere(
        (l) => l.langue == current.langue,
        orElse: () => AppLanguage.fr,
      );
      notifyListeners();
    } on AppException {
      // Hors ligne : on garde la liste connue.
    }
  }

  Future<void> setLanguage(AppLanguage value) async {
    if (value == current) return;
    current = value;
    notifyListeners();
    await _repository.saveChoice(value.langue);
  }

  /// Réglages (voix, vitesse) d'une langue ; français si elle n'est pas active.
  AppLanguage byCode(String? langue) => languages.firstWhere(
    (l) => l.langue == (langue ?? current.langue),
    orElse: () => AppLanguage.fr,
  );
}
