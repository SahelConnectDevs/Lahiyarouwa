import '../../../../core/utils/dates.dart';
import 'pf_method_model.dart';

/// Prochain geste calculé par l'API pour la méthode en cours.
class PfReminderModel {
  const PfReminderModel({
    required this.mode,
    required this.echeance,
    required this.joursRestants,
    required this.enRetard,
    required this.aPrevoir,
    this.heure,
  });

  factory PfReminderModel.fromJson(Map<String, dynamic> json) =>
      PfReminderModel(
        mode: RappelMode.fromApi(json['mode']),
        echeance: Dates.parse(json['echeance'])!,
        joursRestants: (json['joursRestants'] as num).toInt(),
        enRetard: json['enRetard'] == true,
        aPrevoir: json['aPrevoir'] == true,
        heure: json['heure'] as String?,
      );

  final RappelMode mode;

  /// Date du prochain renouvellement, injection ou retrait.
  final DateTime echeance;
  final int joursRestants;
  final bool enRetard;

  /// true quand l'échéance approche (fenêtre de prévenance) ou est dépassée.
  final bool aPrevoir;

  /// Heure du rappel quotidien (pilule), `HH:MM`.
  final String? heure;

  String get title => switch (mode) {
    RappelMode.quotidien => 'Nouvelle plaquette',
    RappelMode.intervalle => 'Prochaine injection',
    _ => 'Fin de protection',
  };

  /// « Aujourd'hui », « Dans 12 jours », « En retard de 3 jours ».
  String get whenLabel {
    if (joursRestants == 0) return 'Aujourd’hui';
    if (joursRestants < 0) {
      final n = -joursRestants;
      return 'En retard de $n jour${n > 1 ? 's' : ''}';
    }
    return 'Dans $joursRestants jour${joursRestants > 1 ? 's' : ''}';
  }
}

/// Méthode suivie par l'utilisatrice (`GET /planification/ma-methode`),
/// en cours ou arrêtée (historique).
class PfRecordModel {
  const PfRecordModel({
    required this.id,
    required this.enCours,
    required this.methode,
    required this.dateDebut,
    this.dateFin,
    this.raisonArret,
    this.heureRappel,
    this.dernierRenouvellement,
    this.notes,
    this.prochainRappel,
  });

  factory PfRecordModel.fromJson(Map<String, dynamic> json) {
    final rappel = json['prochainRappel'] as Map<String, dynamic>?;
    return PfRecordModel(
      id: json['id'].toString(),
      enCours: json['statut'] == 'en_cours',
      methode: PfMethodModel.fromJson(json['methode'] as Map<String, dynamic>),
      dateDebut: Dates.parse(json['dateDebut'])!,
      dateFin: Dates.parse(json['dateFin']),
      raisonArret: json['raisonArret'] as String?,
      heureRappel: json['heureRappel'] as String?,
      dernierRenouvellement: Dates.parse(json['dernierRenouvellement']),
      notes: json['notes'] as String?,
      prochainRappel: rappel == null ? null : PfReminderModel.fromJson(rappel),
    );
  }

  final String id;
  final bool enCours;
  final PfMethodModel methode;
  final DateTime dateDebut;
  final DateTime? dateFin;
  final String? raisonArret;
  final String? heureRappel;
  final DateTime? dernierRenouvellement;
  final String? notes;
  final PfReminderModel? prochainRappel;
}
