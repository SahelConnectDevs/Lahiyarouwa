import 'package:flutter/foundation.dart';

import '../../../core/errors/app_exception.dart';
import '../data/assistant_repository.dart';
import '../data/models/assistant_models.dart';
import '../services/speech_reader.dart';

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

  /// Identifiant stable (lecture à voix haute en cours).
  String get key => answer?.id ?? faq?.id ?? 'q:$text';

  /// Ce qui est lu à haute voix : l'alerte d'abord, puis la réponse.
  String get spokenText {
    if (faq != null) return '${faq!.question}. ${faq!.reponse}';
    final a = answer;
    if (a == null) return text ?? '';
    return [
      if (a.urgence && a.messageUrgence != null) a.messageUrgence!,
      if (a.reponse != null) a.reponse!.reponse else a.message ?? '',
    ].join(' ');
  }
}

/// Conversation avec l'assistant (gardée en mémoire le temps de la session),
/// langue choisie et lecture des réponses à haute voix.
class AssistantProvider extends ChangeNotifier {
  AssistantProvider(this._repository, {SpeechReader? reader})
    : _reader = reader ?? DeviceSpeechReader() {
    _reader.onDone = () {
      if (_disposed || speakingKey == null) return;
      speakingKey = null;
      notifyListeners();
    };
  }

  final AssistantRepository _repository;
  final SpeechReader _reader;
  bool _disposed = false;

  List<ChatMessage> messages = const [];
  List<FaqSuggestion> starters = const [];
  bool isAsking = false;
  String? errorMessage;

  /// Langues proposées (au moins le français).
  List<AssistantLanguage> languages = const [AssistantLanguage.fr];
  AssistantLanguage language = AssistantLanguage.fr;

  /// Lire chaque nouvelle réponse automatiquement.
  bool autoRead = false;

  /// Message en cours de lecture ([ChatMessage.key]), ou null.
  String? speakingKey;

  /// Avis déjà donnés (id de question → utile ?).
  final Map<String, bool> feedbackGiven = {};

  /// Langues puis questions fréquentes, à l'ouverture de l'écran.
  Future<void> load() async {
    if (languages.length == 1) {
      try {
        final list = await _repository.fetchLanguages();
        if (list.isNotEmpty) {
          languages = list;
          language = list.firstWhere(
            (l) => l.langue == language.langue,
            orElse: () => list.first,
          );
          notifyListeners();
        }
      } on AppException {
        // Hors ligne : on reste en français.
      }
    }
    await loadStarters();
  }

  Future<void> loadStarters() async {
    if (starters.isNotEmpty) return;
    try {
      starters = await _repository.fetchStarters(langue: language.langue);
      notifyListeners();
    } on AppException {
      // Sans suggestions, l'utilisatrice peut toujours taper sa question.
    }
  }

  /// Change de langue : nouvelle conversation, questions fréquentes de la langue.
  Future<void> setLanguage(AssistantLanguage value) async {
    if (value.langue == language.langue) return;
    await stopSpeaking();
    language = value;
    messages = const [];
    starters = const [];
    errorMessage = null;
    notifyListeners();
    await loadStarters();
  }

  void toggleAutoRead() {
    autoRead = !autoRead;
    if (!autoRead) stopSpeaking();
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

  Future<void> _run(Future<ChatMessage> Function() call) async {
    await stopSpeaking();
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
    if (speakingKey == message.key) {
      await stopSpeaking();
      return;
    }
    await _reader.stop();
    speakingKey = message.key;
    errorMessage = null;
    notifyListeners();
    final ok = await _reader.speak(
      message.spokenText,
      voice: language.voix,
      rate: language.vitesse,
    );
    if (!ok) {
      speakingKey = null;
      errorMessage =
          'La lecture à haute voix en ${language.libelle.toLowerCase()} n’est pas '
          'disponible sur ce téléphone.';
      notifyListeners();
    }
  }

  Future<void> stopSpeaking() async {
    await _reader.stop();
    if (!_disposed && speakingKey != null) {
      speakingKey = null;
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

  @override
  void dispose() {
    _disposed = true;
    _reader.onDone = null;
    _reader.stop();
    super.dispose();
  }

  void reset() {
    _reader.stop();
    messages = const [];
    starters = const [];
    languages = const [AssistantLanguage.fr];
    language = AssistantLanguage.fr;
    autoRead = false;
    speakingKey = null;
    isAsking = false;
    errorMessage = null;
    feedbackGiven.clear();
    notifyListeners();
  }
}
