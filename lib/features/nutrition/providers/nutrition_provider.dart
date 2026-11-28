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

  final Map<String, List<NutritionFicheModel>> _byPeriod = {};
  List<NutritionFicheModel>? byPeriod(String periode) => _byPeriod[periode];

  Future<void> load() async {
    status = LoadStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      forMe = await _repository.fetchForMe();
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
      _byPeriod[periode] = await _repository.fetchByPeriod(periode);
      notifyListeners();
    } on AppException catch (e) {
      errorMessage = e.message;
      notifyListeners();
    }
  }

  void reset() {
    status = LoadStatus.initial;
    forMe = const NutritionForMe();
    errorMessage = null;
    _byPeriod.clear();
    notifyListeners();
  }
}
