import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/utils/load_status.dart';
import '../data/models/pf_method_model.dart';
import '../data/models/pf_record_model.dart';
import '../data/planning_familial_repository.dart';

/// Écran « Planification familiale » : catalogue, méthode en cours avec son
/// prochain rappel, historique.
class PlanningFamilialProvider extends ChangeNotifier {
  PlanningFamilialProvider(this._repository);

  final PlanningFamilialRepository _repository;

  LoadStatus status = LoadStatus.initial;
  List<PfMethodModel> methods = const [];
  PfRecordModel? current;
  List<PfRecordModel> history = const [];
  String? errorMessage;
  bool isSaving = false;

  /// Méthodes arrêtées (l'historique sans la méthode en cours).
  List<PfRecordModel> get pastMethods =>
      history.where((r) => !r.enCours).toList();

  Future<void> load() async {
    status = LoadStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      final results = await Future.wait([
        _repository.fetchMethods(),
        _repository.fetchCurrent(),
        _repository.fetchHistory(),
      ]);
      methods = results[0] as List<PfMethodModel>;
      current = results[1] as PfRecordModel?;
      history = results[2] as List<PfRecordModel>;
      status = LoadStatus.loaded;
    } on AppException catch (e) {
      errorMessage = e.message;
      status = LoadStatus.error;
    }
    notifyListeners();
  }

  Future<bool> start(
    PfMethodModel method,
    DateTime dateDebut, {
    String? heure,
  }) => _mutate(
    () => _repository.start(
      methode: method.code,
      dateDebut: dateDebut,
      heureRappel: method.rappelMode == RappelMode.quotidien ? heure : null,
    ),
  );

  Future<bool> renew(DateTime date) => _mutate(() => _repository.renew(date));

  Future<bool> stop(DateTime date, {String? raison}) => _mutate(
    () => _repository.stop(date: date, raison: raison),
    keepCurrent: false,
  );

  Future<bool> updateReminderTime(String heure) =>
      _mutate(() => _repository.updateReminderTime(heure));

  Future<bool> _mutate(
    Future<PfRecordModel> Function() action, {
    bool keepCurrent = true,
  }) async {
    isSaving = true;
    errorMessage = null;
    notifyListeners();
    try {
      final record = await action();
      current = keepCurrent ? record : null;
      history = await _repository.fetchHistory();
      return true;
    } on ValidationException catch (e) {
      errorMessage = e.fieldErrors.values.isNotEmpty
          ? e.fieldErrors.values.first
          : e.message;
      return false;
    } on AppException catch (e) {
      errorMessage = e.message;
      return false;
    } finally {
      isSaving = false;
      notifyListeners();
    }
  }

  void reset() {
    status = LoadStatus.initial;
    methods = const [];
    current = null;
    history = const [];
    errorMessage = null;
    isSaving = false;
    notifyListeners();
  }
}
