/// Comment l'app rappelle une méthode (voir `ContraceptiveMethod.rappel`
/// côté API) :
/// - [quotidien] : une prise par jour (pilule), plaquette à renouveler ;
/// - [intervalle] : un geste à refaire régulièrement (injectable) ;
/// - [echeance] : une date de fin après la pose (implant, DIU, MAMA) ;
/// - [aucun] : pas de rappel (préservatif, collier du cycle...).
enum RappelMode {
  quotidien,
  intervalle,
  echeance,
  aucun;

  static RappelMode fromApi(Object? value) => switch (value) {
    'quotidien' => RappelMode.quotidien,
    'intervalle' => RappelMode.intervalle,
    'echeance' => RappelMode.echeance,
    _ => RappelMode.aucun,
  };

  /// Libellé du geste de renouvellement, null si la méthode ne se renouvelle pas.
  String? get renewLabel => switch (this) {
    RappelMode.quotidien => 'Nouvelle plaquette commencée',
    RappelMode.intervalle => 'Injection faite',
    RappelMode.echeance => 'Méthode remplacée',
    RappelMode.aucun => null,
  };
}

/// Une méthode de planification familiale du catalogue
/// (`GET /planification/methodes`, contenu géré depuis l'admin-web).
class PfMethodModel {
  const PfMethodModel({
    required this.code,
    required this.nom,
    required this.categorie,
    required this.efficacite,
    this.hormonale = false,
    this.resume,
    this.dureeProtection,
    this.avantages = const [],
    this.effetsSecondaires = const [],
    this.conditions = const [],
    this.rappelMode = RappelMode.aucun,
  });

  factory PfMethodModel.fromJson(Map<String, dynamic> json) {
    List<String> list(String key) =>
        ((json[key] as List?) ?? const []).map((e) => e.toString()).toList();
    final rappel = json['rappel'] as Map<String, dynamic>?;
    return PfMethodModel(
      code: json['code'] as String,
      nom: json['nom'] as String,
      categorie: (json['categorie'] as String?) ?? 'courte',
      efficacite: (json['efficacite'] as String?) ?? 'efficace',
      hormonale: (json['hormonale'] as bool?) ?? false,
      resume: json['resume'] as String?,
      dureeProtection: json['dureeProtection'] as String?,
      avantages: list('avantages'),
      effetsSecondaires: list('effetsSecondaires'),
      conditions: list('conditions'),
      rappelMode: RappelMode.fromApi(rappel?['mode']),
    );
  }

  /// Identifiant stable, ex : `injectable`.
  final String code;
  final String nom;

  /// `longue`, `courte` ou `urgence`.
  final String categorie;

  /// `tres_efficace`, `efficace` ou `depend_usage`.
  final String efficacite;
  final bool hormonale;
  final String? resume;
  final String? dureeProtection;
  final List<String> avantages;
  final List<String> effetsSecondaires;
  final List<String> conditions;
  final RappelMode rappelMode;

  String get categorieLabel => switch (categorie) {
    'longue' => 'Longue durée',
    'urgence' => 'Urgence',
    _ => 'Courte durée',
  };

  String get efficaciteLabel => switch (efficacite) {
    'tres_efficace' => 'Très efficace',
    'depend_usage' => 'Dépend de l’utilisation',
    _ => 'Efficace',
  };

  /// La méthode d'urgence ne se « suit » pas dans le temps.
  bool get canBeFollowed => categorie != 'urgence';
}
