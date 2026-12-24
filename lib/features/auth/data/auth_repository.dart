import '../../../core/errors/app_exception.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/endpoints.dart';
import '../../../core/utils/dates.dart';
import 'models/user_model.dart';

/// Parle au backend Express pour l'authentification.
///
/// Ne connaît rien de Provider ni de l'UI : fait uniquement des appels
/// API et mappe les réponses en modèles, ou laisse remonter une
/// AppException levée par ApiClient. Sert de modèle pour les
/// repositories des autres features.
class AuthRepository {
  AuthRepository(this._apiClient);

  final ApiClient _apiClient;

  /// Connexion par numéro de téléphone au format international
  /// (`+22790123456`, tel que fourni par `PhoneFieldWidget`).
  Future<UserModel> login({
    required String phone,
    required String password,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.auth.login,
      data: {'phone': phone, 'password': password},
    );
    return _storeSession(response.data);
  }

  /// Crée le compte et ouvre directement la session (l'API renvoie
  /// `{ token, user }` comme pour la connexion).
  Future<UserModel> register({
    required String name,
    required String phone,
    required String password,
    DateTime? birthDate,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.auth.register,
      data: {
        'name': name,
        'phone': phone,
        'password': password,
        if (birthDate != null) 'birthDate': Dates.toApiDate(birthDate),
        // Case cochée sur l'écran d'inscription : l'API refuse le compte sans.
        'consentement': true,
      },
    );
    return _storeSession(response.data);
  }

  Future<UserModel> _storeSession(dynamic body) async {
    final data = body as Map<String, dynamic>;
    // Compte administrateur ou agent communautaire : l'API attend un code
    // envoyé par e-mail (double authentification) au lieu de renvoyer un
    // token. Ces comptes utilisent l'espace web, pas l'app.
    if (data['mfaRequired'] == true) {
      throw const ServerException(
        'Ce compte se connecte sur admin.lahiyarouwadayaro.com avec son e-mail, pas dans l’application.',
      );
    }
    await _apiClient.saveToken(data['token'] as String);
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  /// Renvoie null s'il n'y a pas de session en cours (pas de token stocké),
  /// sans faire d'appel réseau dans ce cas.
  Future<UserModel?> fetchCurrentUser() async {
    final token = await _apiClient.readToken();
    if (token == null) return null;

    final response = await _apiClient.get(ApiEndpoints.auth.me);
    return UserModel.fromJson(response.data as Map<String, dynamic>);
  }

  Future<void> logout() => _apiClient.clearToken();

  /// Modifie le profil. Un champ absent (null) n'est pas touché ; pour
  /// effacer l'e-mail ou la date de naissance, passer [clearEmail] /
  /// [clearBirthDate]. Changer ou effacer l'e-mail exige
  /// [currentPassword] (l'API répond sinon 422 sur ce champ).
  /// Enregistre l'accord au traitement des données de santé (comptes qui
  /// n'en avaient pas) et renvoie le profil à jour.
  Future<UserModel> giveConsent() async {
    final response = await _apiClient.post(
      ApiEndpoints.auth.consent,
      data: {'consentement': true},
    );
    return UserModel.fromJson(response.data as Map<String, dynamic>);
  }

  Future<UserModel> updateProfile({
    String? name,
    String? email,
    bool clearEmail = false,
    DateTime? birthDate,
    bool clearBirthDate = false,
    bool? partageRelais,
    bool? notificationsActives,
    String? currentPassword,
  }) async {
    final response = await _apiClient.patch(
      ApiEndpoints.auth.me,
      data: {
        'name': ?name,
        if (clearEmail) 'email': null else 'email': ?email,
        if (clearBirthDate)
          'birthDate': null
        else if (birthDate != null)
          'birthDate': Dates.toApiDate(birthDate),
        'partageRelais': ?partageRelais,
        'notificationsActives': ?notificationsActives,
        'currentPassword': ?currentPassword,
      },
    );
    return UserModel.fromJson(response.data as Map<String, dynamic>);
  }

  /// Change le mot de passe : l'API invalide toutes les autres sessions et
  /// renvoie un nouveau token, enregistré ici pour la session en cours.
  Future<UserModel> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final response = await _apiClient.post(
      ApiEndpoints.auth.password,
      data: {'currentPassword': currentPassword, 'newPassword': newPassword},
    );
    return _storeSession(response.data);
  }

  /// Supprime définitivement le compte et toutes ses données (grossesse,
  /// enfants, vaccins, alertes...), puis efface le token local.
  Future<void> deleteAccount(String password) async {
    await _apiClient.delete(ApiEndpoints.auth.me, data: {'password': password});
    await _apiClient.clearToken();
  }

  /// Agent communautaire qui suit l'utilisatrice, ou null.
  Future<AgentContact?> fetchAgent() async {
    final response = await _apiClient.get(ApiEndpoints.auth.agent);
    final data = response.data;
    return data is Map<String, dynamic> ? AgentContact.fromJson(data) : null;
  }
}
