/// Une question-réponse validée (`GET /assistant/faq/:id`, ou la réponse
/// trouvée par l'assistant).
class FaqAnswer {
  const FaqAnswer({
    required this.id,
    required this.question,
    required this.reponse,
  });

  factory FaqAnswer.fromJson(Map<String, dynamic> json) => FaqAnswer(
    id: json['id'].toString(),
    question: json['question'] as String,
    reponse: json['reponse'] as String,
  );

  final String id;
  final String question;
  final String reponse;
}

/// Question proposée en un toucher.
class FaqSuggestion {
  const FaqSuggestion({required this.id, required this.question});

  factory FaqSuggestion.fromJson(Map<String, dynamic> json) => FaqSuggestion(
    id: json['id'].toString(),
    question: json['question'] as String,
  );

  final String id;
  final String question;
}

/// Réponse de `POST /assistant/question`.
class AssistantAnswer {
  const AssistantAnswer({
    required this.id,
    required this.answered,
    required this.urgence,
    this.messageUrgence,
    this.reponse,
    this.message,
    this.suggestions = const [],
  });

  factory AssistantAnswer.fromJson(Map<String, dynamic> json) {
    final reponse = json['reponse'] as Map<String, dynamic>?;
    return AssistantAnswer(
      id: json['id'].toString(),
      answered: json['statut'] == 'repondu',
      urgence: json['urgence'] == true,
      messageUrgence: json['messageUrgence'] as String?,
      reponse: reponse == null ? null : FaqAnswer.fromJson(reponse),
      message: json['message'] as String?,
      suggestions: ((json['suggestions'] as List?) ?? const [])
          .map((e) => FaqSuggestion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  /// Identifiant de la question enregistrée (pour l'avis « utile ? »).
  final String id;

  /// Une réponse validée correspond à la question.
  final bool answered;

  /// La question évoque un signe de danger : orienter vers le centre de santé.
  final bool urgence;
  final String? messageUrgence;
  final FaqAnswer? reponse;

  /// Message quand aucune réponse validée ne correspond.
  final String? message;
  final List<FaqSuggestion> suggestions;
}
