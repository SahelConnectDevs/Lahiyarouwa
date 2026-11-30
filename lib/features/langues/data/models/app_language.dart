/// Langue proposée dans l'app (`GET /assistant/langues`) : contenus traduits
/// par l'équipe dans l'admin-web, et voix utilisée pour la lecture à haute voix.
class AppLanguage {
  const AppLanguage({
    required this.langue,
    required this.libelle,
    this.nom,
    this.intro,
    this.voix,
    this.vitesse = 0.5,
  });

  factory AppLanguage.fromJson(Map<String, dynamic> json) => AppLanguage(
    langue: json['langue'] as String,
    libelle: json['libelle'] as String,
    nom: json['nom'] as String?,
    intro: json['intro'] as String?,
    voix: json['voix'] as String?,
    vitesse: (json['vitesse'] as num?)?.toDouble() ?? 0.5,
  );

  /// Français : toujours disponible, y compris hors ligne.
  static const fr = AppLanguage(
    langue: 'fr',
    libelle: 'Français',
    voix: 'fr-FR',
  );

  /// Nom des langues connues, avant que la liste ne soit chargée.
  static const libelles = {'fr': 'Français', 'ha': 'Hausa', 'dje': 'Zarma'};

  /// Code de langue (`fr`, `ha`, `dje`).
  final String langue;
  final String libelle;

  /// Nom de l'assistant dans cette langue.
  final String? nom;

  /// Avertissement affiché en haut de l'écran de l'assistant.
  final String? intro;

  /// Voix de synthèse du téléphone (code BCP 47), ou null.
  final String? voix;

  /// Vitesse de lecture, de 0,2 (lent) à 1.
  final double vitesse;

  @override
  bool operator ==(Object other) =>
      other is AppLanguage && other.langue == langue;

  @override
  int get hashCode => langue.hashCode;
}
