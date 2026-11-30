import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/utils/load_status.dart';
import '../data/models/nutrition_models.dart';
import '../data/nutrition_repository.dart';

/// Écran « Nutrition » : fiches personnalisées, et catalogue par période
/// chargé à la demande.
class NutritionProvider extends ChangeNotifier {
  NutritionProvider(this._repository);

  final NutritionRepository _repository;

  LoadStatus status = LoadStatus.initial;
  NutritionForMe forMe = const NutritionForMe();
  String? errorMessage;

  /// Langue des contenus choisie dans l'app (voir LanguageProvider).
  String langue = 'fr';

  final Map<String, List<NutritionFicheModel>> _byPeriod = {};
  List<NutritionFicheModel>? byPeriod(String periode) => _byPeriod[periode];

  Future<void> load() async {
    status = LoadStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      forMe = await _repository.fetchForMe(langue: langue);
      status = LoadStatus.loaded;
    } on AppException catch (e) {
      errorMessage = e.message;
      status = LoadStatus.error;
    }
    notifyListeners();
  }

  /// Charge (une fois) toutes les fiches d'une période.
  Future<void> loadPeriod(String periode) async {
    if (_byPeriod.containsKey(periode)) return;
    try {
      _byPeriod[periode] = await _repository.fetchByPeriod(
        periode,
        langue: langue,
      );
      notifyListeners();
    } on AppException catch (e) {
      errorMessage = e.message;
      notifyListeners();
    }
  }

  /// Nouvelle langue : les fiches déjà chargées sont rechargées dans celle-ci.
  Future<void> changeLanguage(String value) async {
    if (value == langue) return;
    langue = value;
    _byPeriod.clear();
    if (status != LoadStatus.initial) await load();
  }

  void reset() {
    status = LoadStatus.initial;
    forMe = const NutritionForMe();
    errorMessage = null;
    _byPeriod.clear();
    notifyListeners();
  }
}
