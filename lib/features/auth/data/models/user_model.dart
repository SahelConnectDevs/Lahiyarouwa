import '../../../../core/utils/dates.dart';

/// Utilisateur authentifié, tel que renvoyé par `/auth/login` et `/auth/me`.
///
/// Le backend identifie les comptes par téléphone : [email] est donc
/// facultatif (null pour un compte créé uniquement avec un numéro).
class UserModel {
  const UserModel({
    required this.id,
    required this.name,
    this.phone,
    this.email,
    this.birthDate,
    this.role = 'user',
    this.partageRelais = false,
    this.mustChangePassword = false,
    this.notificationsActives = true,
    this.consentementRequis = false,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) => UserModel(
    id: json['id'].toString(),
    name: json['name'] as String,
    phone: json['phone'] as String?,
    email: json['email'] as String?,
    birthDate: Dates.parse(json['birthDate']),
    role: (json['role'] as String?) ?? 'user',
    partageRelais: json['partageRelais'] == true,
    mustChangePassword: json['mustChangePassword'] == true,
    notificationsActives: json['notificationsActives'] != false,
    consentementRequis: json['consentementRequis'] == true,
  );

  final String id;
  final String name;

  /// Numéro au format international, ex: `+22790123456`.
  final String? phone;
  final String? email;
  final DateTime? birthDate;

  /// `user`, `relais` ou `admin`.
  final String role;

  /// Consentement au partage du suivi (grossesse, PF, rappels) avec son
  /// agent communautaire.
  final bool partageRelais;

  /// Mot de passe provisoire (donné par un agent ou un admin) à remplacer
  /// avant d'utiliser l'app.
  final bool mustChangePassword;

  /// Rappels envoyés sur le téléphone (CPN, vaccins, PF).
  final bool notificationsActives;

  /// Accord au traitement des données de santé pas encore enregistré
  /// (compte créé avant que l'app ne le demande) : `ConsentPage` d'abord.
  final bool consentementRequis;
}

/// Agent communautaire qui suit l'utilisatrice (`GET /auth/me/agent`).
class AgentContact {
  const AgentContact({required this.name, this.phone});

  factory AgentContact.fromJson(Map<String, dynamic> json) => AgentContact(
    name: json['name'] as String,
    phone: json['phone'] as String?,
  );

  final String name;
  final String? phone;
}
