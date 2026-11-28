import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/utils/load_status.dart';
import '../../vaccination/data/models/vaccine_entry_model.dart';
import '../data/enfant_repository.dart';
import '../data/models/child_model.dart';

/// Enfants de l'utilisatrice (écran « Mes enfants ») et calendrier vaccinal
/// de chacun, chargé à l'ouverture de sa fiche.
class EnfantProvider extends ChangeNotifier {
  EnfantProvider(this._repository);

  final EnfantRepository _repository;

  LoadStatus status = LoadStatus.initial;
  List<ChildModel> children = const [];
  String? errorMessage;

  /// Erreurs par champ renvoyées par l'API (422) lors d'un ajout/modification.
  Map<String, String> fieldErrors = const {};
  bool isSaving = false;

  final Map<String, List<VaccineEntryModel>> _calendars = {};
  final Set<String> _loadingCalendars = {};

  /// Calendrier vaccinal déjà chargé pour cet enfant, ou null.
  List<VaccineEntryModel>? calendarOf(String childId) => _calendars[childId];
  bool isCalendarLoading(String childId) => _loadingCalendars.contains(childId);

  ChildModel? byId(String id) {
    for (final child in children) {
      if (child.id == id) return child;
    }
    return null;
  }

  Future<void> load() async {
    status = LoadStatus.loading;
    errorMessage = null;
    notifyListeners();
    try {
      children = await _repository.fetchChildren();
      status = LoadStatus.loaded;
    } on AppException catch (e) {
      errorMessage = e.message;
      status = LoadStatus.error;
    }
    notifyListeners();
  }

  /// Ajoute (sans [id]) ou modifie un enfant. Renvoie l'enfant enregistré,
  /// ou null en cas d'erreur ([errorMessage] / [fieldErrors]).
  Future<ChildModel?> save({
    String? id,
    required String prenom,
    required DateTime dateNaissance,
    ChildSex? sexe,
    int? poidsNaissanceGrammes,
  }) async {
    isSaving = true;
    errorMessage = null;
    fieldErrors = const {};
    notifyListeners();
    try {
      final child = id == null
          ? await _repository.addChild(
              prenom: prenom,
              dateNaissance: dateNaissance,
              sexe: sexe,
              poidsNaissanceGrammes: poidsNaissanceGrammes,
            )
          : await _repository.updateChild(
              id,
              prenom: prenom,
              dateNaissance: dateNaissance,
              sexe: sexe,
              poidsNaissanceGrammes: poidsNaissanceGrammes,
            );
      children = [
        for (final c in children)
          if (c.id != child.id) c,
        child,
      ]..sort((a, b) => b.dateNaissance.compareTo(a.dateNaissance));
      // La date de naissance a pu changer : les dates prévues aussi.
      _calendars.remove(child.id);
      status = LoadStatus.loaded;
      return child;
    } on ValidationException catch (e) {
      errorMessage = e.message;
      fieldErrors = e.fieldErrors;
      return null;
    } on AppException catch (e) {
      errorMessage = e.message;
      return null;
    } finally {
      isSaving = false;
      notifyListeners();
    }
  }

  Future<bool> remove(String id) async {
    isSaving = true;
    errorMessage = null;
    notifyListeners();
    try {
      await _repository.deleteChild(id);
      children = children.where((c) => c.id != id).toList();
      _calendars.remove(id);
      return true;
    } on AppException catch (e) {
      errorMessage = e.message;
      return false;
    } finally {
      isSaving = false;
      notifyListeners();
    }
  }

  Future<void> loadCalendar(String childId) async {
    _loadingCalendars.add(childId);
    errorMessage = null;
    notifyListeners();
    try {
      _calendars[childId] = await _repository.fetchCalendar(childId);
    } on AppException catch (e) {
      errorMessage = e.message;
    } finally {
      _loadingCalendars.remove(childId);
      notifyListeners();
    }
  }

  /// Enregistre une dose reçue puis recharge le calendrier de l'enfant.
  Future<bool> recordDose(String childId, String vaccinId, DateTime date) =>
      _mutateCalendar(
        childId,
        () => _repository.recordDose(
          childId: childId,
          vaccinId: vaccinId,
          date: date,
        ),
      );

  /// Annule une dose enregistrée par erreur.
  Future<bool> cancelDose(String childId, String doseId) =>
      _mutateCalendar(childId, () => _repository.deleteDose(doseId));

  Future<bool> _mutateCalendar(
    String childId,
    Future<void> Function() action,
  ) async {
    isSaving = true;
    errorMessage = null;
    notifyListeners();
    try {
      await action();
      _calendars[childId] = await _repository.fetchCalendar(childId);
      return true;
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
    children = const [];
    errorMessage = null;
    fieldErrors = const {};
    isSaving = false;
    _calendars.clear();
    _loadingCalendars.clear();
    notifyListeners();
  }
}
