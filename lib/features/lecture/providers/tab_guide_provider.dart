import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../data/tab_guide_repository.dart';
import '../tab_guides.dart';

/// Explications « Comment ça marche ? » des écrans, dans la langue choisie.
/// Tant qu'elles ne sont pas chargées (hors ligne...), la copie française
/// intégrée à l'app ([TabGuides]) est lue.
class TabGuideProvider extends ChangeNotifier {
  TabGuideProvider(this._repository);

  final TabGuideRepository _repository;

  Map<String, TabGuideText> _guides = const {};
  String langue = 'fr';

  /// Texte et langue de lecture de l'écran [onglet].
  TabGuideText guide(String onglet) =>
      _guides[onglet] ??
      (texte: TabGuides.byOnglet[onglet] ?? '', langue: 'fr', audio: null);

  Future<void> load() async {
    try {
      _guides = await _repository.fetch(langue);
      notifyListeners();
    } on AppException {
      // Hors ligne : on garde les textes déjà chargés ou la copie intégrée.
    }
  }

  Future<void> changeLanguage(String value) async {
    if (value == langue) return;
    langue = value;
    await load();
  }
}
