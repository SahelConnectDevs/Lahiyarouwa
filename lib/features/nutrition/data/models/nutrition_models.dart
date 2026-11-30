/// Une fiche nutrition (`GET /nutrition`), gérée depuis l'admin-web.
class NutritionFicheModel {
  const NutritionFicheModel({
    required this.code,
    required this.titre,
    required this.contenu,
    required this.periode,
    this.aliments = const [],
    this.aEviter = const [],
    this.icone,
    this.langue = 'fr',
  });

  factory NutritionFicheModel.fromJson(Map<String, dynamic> json) {
    List<String> list(String key) =>
        ((json[key] as List?) ?? const []).map((e) => e.toString()).toList();
    return NutritionFicheModel(
      code: json['code'] as String,
      titre: json['titre'] as String,
      contenu: json['contenu'] as String,
      periode: (json['periode'] as String?) ?? 'grossesse',
      aliments: list('aliments'),
      aEviter: list('aEviter'),
      icone: json['icone'] as String?,
      langue: (json['langue'] as String?) ?? 'fr',
    );
  }

  final String code;
  final String titre;
  final String contenu;

  /// `grossesse`, `allaitement` ou `enfant`.
  final String periode;

  /// Aliments conseillés, disponibles localement.
  final List<String> aliments;
  final List<String> aEviter;
  final String? icone;

  /// Langue du texte : celle demandée, ou `fr` si la fiche n'est pas traduite.
  final String langue;

  /// Texte lu à haute voix.
  String get spokenText => [
    titre,
    contenu,
    if (aliments.isNotEmpty) 'Aliments conseillés : ${aliments.join(', ')}.',
    if (aEviter.isNotEmpty) 'À éviter : ${aEviter.join(', ')}.',
  ].join(' ');
}

/// Fiches de l'âge d'un enfant.
class ChildNutrition {
  const ChildNutrition({
    required this.childId,
    required this.prenom,
    required this.ageMois,
    required this.fiches,
  });

  final String childId;
  final String prenom;
  final int ageMois;
  final List<NutritionFicheModel> fiches;
}

/// Réponse de `GET /nutrition/pour-moi` : ce qui concerne l'utilisatrice
/// aujourd'hui (grossesse en cours, allaitement, âge de chaque enfant).
class NutritionForMe {
  const NutritionForMe({
    this.semaineGrossesse,
    this.grossesse = const [],
    this.allaitement = const [],
    this.enfants = const [],
  });

  factory NutritionForMe.fromJson(Map<String, dynamic> json) {
    List<NutritionFicheModel> fiches(Object? raw) =>
        ((raw as List?) ?? const [])
            .map((e) => NutritionFicheModel.fromJson(e as Map<String, dynamic>))
            .toList();
    final grossesse = json['grossesse'] as Map<String, dynamic>?;
    return NutritionForMe(
      semaineGrossesse: (grossesse?['semaine'] as num?)?.toInt(),
      grossesse: fiches(grossesse?['fiches']),
      allaitement: fiches(json['allaitement']),
      enfants: ((json['enfants'] as List?) ?? const []).map((e) {
        final item = e as Map<String, dynamic>;
        final enfant = item['enfant'] as Map<String, dynamic>;
        return ChildNutrition(
          childId: enfant['id'].toString(),
          prenom: enfant['prenom'] as String,
          ageMois: (enfant['ageMois'] as num).toInt(),
          fiches: fiches(item['fiches']),
        );
      }).toList(),
    );
  }

  /// Semaine de grossesse en cours, null sans grossesse.
  final int? semaineGrossesse;
  final List<NutritionFicheModel> grossesse;
  final List<NutritionFicheModel> allaitement;
  final List<ChildNutrition> enfants;

  bool get isEmpty =>
      grossesse.isEmpty && allaitement.isEmpty && enfants.isEmpty;
}
