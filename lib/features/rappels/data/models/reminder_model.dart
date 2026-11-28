import '../../../../core/utils/dates.dart';

/// Source d'un rappel.
enum ReminderType {
  pf,
  cpn,
  vaccin;

  static ReminderType fromApi(Object? value) => switch (value) {
    'pf' => ReminderType.pf,
    'cpn' => ReminderType.cpn,
    _ => ReminderType.vaccin,
  };

  String get label => switch (this) {
    ReminderType.pf => 'Planification familiale',
    ReminderType.cpn => 'Consultation prénatale',
    ReminderType.vaccin => 'Vaccin',
  };
}

/// Un rappel unifié (`GET /rappels`) : planification familiale, CPN de la
/// grossesse en cours ou vaccin d'un enfant.
class ReminderModel {
  const ReminderModel({
    required this.type,
    required this.titre,
    required this.date,
    required this.enRetard,
    required this.ref,
  });

  factory ReminderModel.fromJson(Map<String, dynamic> json) => ReminderModel(
    type: ReminderType.fromApi(json['type']),
    titre: json['titre'] as String,
    date: Dates.parse(json['date'])!,
    enRetard: json['enRetard'] == true,
    ref: json['ref'].toString(),
  );

  final ReminderType type;
  final String titre;

  /// Échéance (ou début de la période recommandée pour une CPN à venir).
  final DateTime date;
  final bool enRetard;

  /// Objet concerné : n° de CPN, id d'enfant ou id de la méthode suivie.
  final String ref;

  /// « En retard », « Aujourd'hui », « Demain », « Dans 5 jours ».
  String whenLabel({DateTime? now}) {
    if (enRetard) return 'En retard';
    final days = Dates.daysFromToday(date, now: now);
    if (days <= 0) return 'Aujourd’hui';
    if (days == 1) return 'Demain';
    return 'Dans $days jours';
  }
}
