import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../data/auth_repository.dart';
import '../data/models/user_model.dart';

enum AuthStatus { unknown, authenticated, unauthenticated }

/// État d'authentification global de l'app, fourni en haut de l'arbre
/// (voir main.dart) et lu par les features qui ont besoin de savoir
/// qui est connecté ou de guarder une route.
class AuthProvider extends ChangeNotifier {
  AuthProvider(this._authRepository);

  final AuthRepository _authRepository;

  AuthStatus status = AuthStatus.unknown;
  UserModel? currentUser;
  String? errorMessage;

  /// Erreurs par champ renvoyées par l'API (ex: `phone` déjà utilisé).
  Map<String, String> fieldErrors = const {};
  bool isLoading = false;

  /// Prénom (premier mot du nom), pour les salutations.
  String get firstName => currentUser?.name.trim().split(' ').first ?? '';

  /// À appeler une fois au démarrage (voir main.dart) pour restaurer
  /// une session existante à partir du token stocké.
  Future<void> restoreSession() async {
    try {
      final user = await _authRepository.fetchCurrentUser();
      currentUser = user;
      status = user != null
          ? AuthStatus.authenticated
          : AuthStatus.unauthenticated;
    } on AppException {
      status = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<bool> login({required String phone, required String password}) =>
      _authenticate(
        () => _authRepository.login(phone: phone, password: password),
      );

  Future<bool> register({
    required String name,
    required String phone,
    required String password,
    DateTime? birthDate,
  }) => _authenticate(
    () => _authRepository.register(
      name: name,
      phone: phone,
      password: password,
      birthDate: birthDate,
    ),
  );

  Future<bool> _authenticate(Future<UserModel> Function() call) async {
    isLoading = true;
    errorMessage = null;
    fieldErrors = const {};
    notifyListeners();

    try {
      currentUser = await call();
      status = AuthStatus.authenticated;
      return true;
    } on AppException catch (e) {
      errorMessage = e.message;
      if (e is ValidationException) fieldErrors = e.fieldErrors;
      status = AuthStatus.unauthenticated;
      return false;
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  /// Efface le message d'erreur affiché (ex: en quittant un formulaire).
  void clearError() {
    if (errorMessage == null && fieldErrors.isEmpty) return;
    errorMessage = null;
    fieldErrors = const {};
    notifyListeners();
  }

  Future<void> logout() async {
    await _authRepository.logout();
    currentUser = null;
    agent = null;
    status = AuthStatus.unauthenticated;
    notifyListeners();
  }

  // --- Compte : profil, mot de passe, consentement, suppression -----------

  /// Enregistrement en cours depuis un écran du compte (distinct de
  /// [isLoading], réservé à la connexion / l'inscription).
  bool isSaving = false;
  AgentContact? agent;

  /// Mot de passe provisoire à remplacer avant d'utiliser l'app.
  bool get mustChangePassword => currentUser?.mustChangePassword ?? false;

  /// Accord au traitement des données de santé à demander avant tout le reste.
  bool get consentRequired => currentUser?.consentementRequis ?? false;

  /// « J'accepte » sur `ConsentPage`.
  Future<bool> giveConsent() => _saveAccount(() async {
    currentUser = await _authRepository.giveConsent();
  });

  Future<bool> updateProfile({
    String? name,
    String? email,
    bool clearEmail = false,
    DateTime? birthDate,
    bool clearBirthDate = false,
    String? currentPassword,
  }) => _saveAccount(() async {
    currentUser = await _authRepository.updateProfile(
      name: name,
      email: email,
      clearEmail: clearEmail,
      birthDate: birthDate,
      clearBirthDate: clearBirthDate,
      currentPassword: currentPassword,
    );
  });

  /// Donne ou retire l'accord de partage du suivi avec l'agent.
  Future<bool> setPartageRelais(bool value) => _saveAccount(() async {
    currentUser = await _authRepository.updateProfile(partageRelais: value);
  });

  /// Active ou coupe les rappels sur le téléphone.
  Future<bool> setNotificationsActives(bool value) => _saveAccount(() async {
    currentUser = await _authRepository.updateProfile(
      notificationsActives: value,
    );
  });

  Future<bool> changePassword({
    required String currentPassword,
    required String newPassword,
  }) => _saveAccount(() async {
    currentUser = await _authRepository.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
  });

  /// Supprime le compte ; en cas de succès la session est fermée et
  /// `_AppRoot` revient à l'accueil.
  Future<bool> deleteAccount(String password) async {
    final ok = await _saveAccount(
      () => _authRepository.deleteAccount(password),
    );
    if (ok) {
      currentUser = null;
      agent = null;
      status = AuthStatus.unauthenticated;
      notifyListeners();
    }
    return ok;
  }

  /// Charge l'agent communautaire (silencieux en cas d'erreur réseau).
  Future<void> loadAgent() async {
    try {
      agent = await _authRepository.fetchAgent();
      notifyListeners();
    } on AppException {
      // L'écran affiche simplement « pas d'agent » : rien de bloquant.
    }
  }

  Future<bool> _saveAccount(Future<void> Function() action) async {
    isSaving = true;
    errorMessage = null;
    fieldErrors = const {};
    notifyListeners();
    try {
      await action();
      return true;
    } on AppException catch (e) {
      errorMessage = e.message;
      if (e is ValidationException) fieldErrors = e.fieldErrors;
      return false;
    } finally {
      isSaving = false;
      notifyListeners();
    }
  }

  /// Appelé par ApiClient.onUnauthorized quand le backend renvoie 401
  /// (token expiré) — voir le câblage dans main.dart.
  void forceLogout() {
    if (status == AuthStatus.unauthenticated) return;
    _authRepository.logout();
    currentUser = null;
    agent = null;
    status = AuthStatus.unauthenticated;
    notifyListeners();
  }
}
