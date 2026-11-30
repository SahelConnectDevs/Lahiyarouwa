import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/services/voice_recorder.dart';
import '../../langues/data/models/app_language.dart';
import '../../lecture/providers/read_aloud_provider.dart';
import '../data/assistant_repository.dart';
import '../data/models/assistant_models.dart';

/// Un message de la conversation : question de l'utilisatrice, réponse de
/// l'assistant, fiche ouverte, message vocal envoyé ou confirmation.
class ChatMessage {
  const ChatMessage.question(this.text)
    : answer = null,
      faq = null,
      voice = null,
      info = null;
  const ChatMessage.answer(AssistantAnswer this.answer)
    : text = null,
      faq = null,
      voice = null,
      info = null;
  const ChatMessage.faq(FaqAnswer this.faq)
    : text = null,
      answer = null,
      voice = null,
      info = null;

  /// Message vocal envoyé à l'agent (durée).
  const ChatMessage.voice(Duration this.voice)
    : text = null,
      answer = null,
      faq = null,
      info = null;

  /// Réponse simple de l'app (ex. confirmation d'envoi du message vocal).
  const ChatMessage.info(String this.info)
    : text = null,
      answer = null,
      faq = null,
      voice = null;

  /// Question tapée par l'utilisatrice.
  final String? text;

  /// Réponse de l'assistant à une question tapée.
  final AssistantAnswer? answer;

  /// Fiche ouverte depuis une suggestion.
  final FaqAnswer? faq;
  final Duration? voice;
  final String? info;

  bool get fromUser => text != null || voice != null;

  /// Identifiant stable (lecture à voix haute en cours).
  String get key =>
      answer?.id ?? faq?.id ?? 'q:${text ?? info ?? voice.toString()}';

  /// Ce qui est lu à haute voix : l'alerte d'abord, puis la réponse.
  String get spokenText {
    if (faq != null) return '${faq!.question}. ${faq!.reponse}';
    final a = answer;
    if (a == null) return text ?? info ?? '';
    return [
      if (a.urgence && a.messageUrgence != null) a.messageUrgence!,
      if (a.reponse != null) a.reponse!.reponse else a.message ?? '',
    ].join(' ');
  }
}

/// Conversation avec l'assistant (gardée en mémoire le temps de la session).
/// La langue est celle choisie dans l'app ([useLanguage]) ; la lecture à
/// haute voix passe par le [ReadAloudProvider] partagé.
class AssistantProvider extends ChangeNotifier {
  AssistantProvider(this._repository, {ReadAloudProvider? readAloud})
    : _readAloud = readAloud ?? ReadAloudProvider();

  final AssistantRepository _repository;
  final ReadAloudProvider _readAloud;

  List<ChatMessage> messages = const [];
  List<FaqSuggestion> starters = const [];
  bool isAsking = false;
  String? errorMessage;
  AppLanguage language = AppLanguage.fr;

  /// Lire chaque nouvelle réponse automatiquement.
  bool autoRead = false;

  /// Avis déjà donnés (id de question → utile ?).
  final Map<String, bool> feedbackGiven = {};

  bool isSpeaking(ChatMessage message) => _readAloud.isSpeaking(message.key);

  Future<void> loadStarters() async {
    if (starters.isNotEmpty) return;
    try {
      starters = await _repository.fetchStarters(langue: language.langue);
      notifyListeners();
    } on AppException {
      // Sans suggestions, l'utilisatrice peut toujours taper sa question.
    }
  }

  /// Langue choisie dans l'app : nouvelle conversation dans cette langue.
  Future<void> useLanguage(AppLanguage value) async {
    if (value == language) {
      // Mêmes langue, réglages peut-être mis à jour (voix, nom).
      language = value;
      return;
    }
    await _readAloud.stop();
    language = value;
    messages = const [];
    starters = const [];
    errorMessage = null;
    notifyListeners();
    await loadStarters();
  }

  void toggleAutoRead() {
    autoRead = !autoRead;
    if (!autoRead) _readAloud.stop();
    notifyListeners();
  }

  Future<void> ask(String question) async {
    final text = question.trim();
    if (text.length < 3 || isAsking) return;
    messages = [...messages, ChatMessage.question(text)];
    await _run(
      () async => ChatMessage.answer(
        await _repository.ask(text, langue: language.langue),
      ),
    );
  }

  /// Suggestion touchée : affiche directement la réponse validée.
  Future<void> openSuggestion(FaqSuggestion suggestion) async {
    if (isAsking) return;
    messages = [...messages, ChatMessage.question(suggestion.question)];
    await _run(
      () async => ChatMessage.faq(
        await _repository.fetchFaq(suggestion.id, langue: language.langue),
      ),
    );
  }

  /// Message vocal pour l'agent. Renvoie true s'il est parti.
  Future<bool> sendVoice(RecordedVoice voice) async {
    if (isAsking) return false;
    messages = [...messages, ChatMessage.voice(voice.duration)];
    final before = messages.length;
    await _run(
      () async => ChatMessage.info(
        await _repository.sendVoice(voice, langue: language.langue),
      ),
    );
    return messages.length > before;
  }

  Future<void> _run(Future<ChatMessage> Function() call) async {
    await _readAloud.stop();
    isAsking = true;
    errorMessage = null;
    notifyListeners();
    ChatMessage? reply;
    try {
      reply = await call();
      messages = [...messages, reply];
    } on AppException catch (e) {
      errorMessage = e.message;
    } finally {
      isAsking = false;
      notifyListeners();
    }
    if (reply != null && autoRead) await speak(reply);
  }

  /// Lit un message à haute voix (ou l'arrête s'il est déjà en lecture).
  Future<void> speak(ChatMessage message) async {
    final error = await _readAloud.toggle(
      message.key,
      message.spokenText,
      language,
    );
    if (error != errorMessage) {
      errorMessage = error;
      notifyListeners();
    }
  }

  Future<void> stopSpeaking() => _readAloud.stop();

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
    _readAloud.stop();
    messages = const [];
    starters = const [];
    language = AppLanguage.fr;
    autoRead = false;
    isAsking = false;
    errorMessage = null;
    feedbackGiven.clear();
    notifyListeners();
  }
}
