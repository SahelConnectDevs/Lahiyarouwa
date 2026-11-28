import '../../../../core/utils/dates.dart';

/// Une notification produite par l'API (`GET /notifications`) : rappel,
/// suivi d'alerte ou message de l'équipe.
class NotificationModel {
  const NotificationModel({
    required this.id,
    required this.type,
    required this.titre,
    required this.corps,
    required this.date,
    this.lu = false,
    this.ecran,
    this.ref,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    final lien = json['lien'] as Map<String, dynamic>?;
    return NotificationModel(
      id: json['id'].toString(),
      type: (json['type'] as String?) ?? 'message',
      titre: json['titre'] as String,
      corps: json['corps'] as String,
      date: Dates.parse(json['date']) ?? DateTime.now(),
      lu: json['lu'] == true,
      ecran: lien?['ecran'] as String?,
      ref: lien?['ref'] as String?,
    );
  }

  final String id;

  /// `rappel`, `alerte` ou `message`.
  final String type;
  final String titre;
  final String corps;
  final DateTime date;
  final bool lu;

  /// Écran à ouvrir : `enfant`, `planification`, `cpn`, `alertes`.
  final String? ecran;
  final String? ref;

  NotificationModel markedRead() => NotificationModel(
    id: id,
    type: type,
    titre: titre,
    corps: corps,
    date: date,
    lu: true,
    ecran: ecran,
    ref: ref,
  );
}

/// Une page de notifications et le nombre total de non lues.
class NotificationPage {
  const NotificationPage({required this.items, required this.nonLues});

  final List<NotificationModel> items;
  final int nonLues;
}
