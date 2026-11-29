import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../data/assistant_repository.dart';
import '../data/models/assistant_models.dart';

/// Un message de la conversation : question de l'utilisatrice ou réponse.
class ChatMessage {
  const ChatMessage.question(this.text) : answer = null, faq = null;
  const ChatMessage.answer(AssistantAnswer this.answer)
    : text = null,
      faq = null;
  const ChatMessage.faq(FaqAnswer this.faq) : text = null, answer = null;

  /// Question tapée par l'utilisatrice.
  final String? text;

  /// Réponse de l'assistant à une question tapée.
  final AssistantAnswer? answer;

  /// Fiche ouverte depuis une suggestion.
  final FaqAnswer? faq;

  bool get fromUser => text != null;
}

/// Conversation avec l'assistant (gardée en mémoire le temps de la session).
class AssistantProvider extends ChangeNotifier {
  AssistantProvider(this._repository);

  final AssistantRepository _repository;

  List<ChatMessage> messages = const [];
  List<FaqSuggestion> starters = const [];
  bool isAsking = false;
  String? errorMessage;

  /// Avis déjà donnés (id de question → utile ?).
  final Map<String, bool> feedbackGiven = {};

  Future<void> loadStarters() async {
    if (starters.isNotEmpty) return;
    try {
      starters = await _repository.fetchStarters();
      notifyListeners();
    } on AppException {
      // Sans suggestions, l'utilisatrice peut toujours taper sa question.
    }
  }

  Future<void> ask(String question) async {
    final text = question.trim();
    if (text.length < 3 || isAsking) return;
    messages = [...messages, ChatMessage.question(text)];
    await _run(() async => ChatMessage.answer(await _repository.ask(text)));
  }

  /// Suggestion touchée : affiche directement la réponse validée.
  Future<void> openSuggestion(FaqSuggestion suggestion) async {
    if (isAsking) return;
    messages = [...messages, ChatMessage.question(suggestion.question)];
    await _run(
      () async => ChatMessage.faq(await _repository.fetchFaq(suggestion.id)),
    );
  }

  Future<void> _run(Future<ChatMessage> Function() call) async {
    isAsking = true;
    errorMessage = null;
    notifyListeners();
    try {
      messages = [...messages, await call()];
    } on AppException catch (e) {
      errorMessage = e.message;
    } finally {
      isAsking = false;
      notifyListeners();
    }
  }

  Future<void> rate(AssistantAnswer answer, {required bool utile}) async {
    if (feedbackGiven.containsKey(answer.id)) return;
    feedbackGiven[answer.id] = utile;
    notifyListeners();
    try {
      await _repository.feedback(answer.id, utile: utile);
    } on AppException {
      // Avis perdu : sans conséquence pour l'utilisatrice.
    }
  }

  void reset() {
    messages = const [];
    starters = const [];
    isAsking = false;
    errorMessage = null;
    feedbackGiven.clear();
    notifyListeners();
  }
}
