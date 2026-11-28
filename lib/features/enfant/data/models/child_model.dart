import '../../../../core/utils/dates.dart';

/// Sexe d'un enfant, tel que l'API l'attend (`F` / `M`).
enum ChildSex {
  fille('F', 'Fille'),
  garcon('M', 'Garçon');

  const ChildSex(this.api, this.label);

  final String api;
  final String label;

  static ChildSex? fromApi(Object? value) => switch (value) {
    'F' => ChildSex.fille,
    'M' => ChildSex.garcon,
    _ => null,
  };
}

/// Un enfant suivi par l'utilisatrice (`GET /enfants`).
class ChildModel {
  const ChildModel({
    required this.id,
    required this.prenom,
    required this.dateNaissance,
    this.sexe,
    this.poidsNaissanceGrammes,
  });

  factory ChildModel.fromJson(Map<String, dynamic> json) => ChildModel(
    id: json['id'].toString(),
    prenom: json['prenom'] as String,
    dateNaissance: Dates.parse(json['dateNaissance'])!,
    sexe: ChildSex.fromApi(json['sexe']),
    poidsNaissanceGrammes: (json['poidsNaissanceGrammes'] as num?)?.toInt(),
  );

  final String id;
  final String prenom;
  final DateTime dateNaissance;
  final ChildSex? sexe;

  /// Poids de naissance en grammes (300 à 7000), facultatif.
  final int? poidsNaissanceGrammes;

  /// Âge lisible : « 12 jours », « 5 semaines », « 8 mois », « 2 ans ».
  String ageLabel({DateTime? now}) {
    final days = -Dates.daysFromToday(dateNaissance, now: now);
    if (days < 0) return 'Pas encore né';
    if (days < 28) return days <= 1 ? '$days jour' : '$days jours';
    if (days < 91) return '${days ~/ 7} semaines';
    final current = now ?? DateTime.now();
    var months =
        (current.year - dateNaissance.year) * 12 +
        current.month -
        dateNaissance.month;
    if (current.day < dateNaissance.day) months--;
    if (months < 24) return '$months mois';
    final years = months ~/ 12;
    return '$years ans';
  }
}
