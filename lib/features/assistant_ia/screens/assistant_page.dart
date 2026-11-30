import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/services/voice_recorder.dart';
import '../../../view/contraction_page.dart' show SignalerSignePage;
import '../../../widgets/feature_ui.dart';
import '../../../widgets/language_menu_button.dart';
import '../../../widgets/listen_button.dart';
import '../../../widgets/voice_note_recorder.dart';
import '../../langues/providers/language_provider.dart';
import '../data/models/assistant_models.dart';
import '../providers/assistant_provider.dart';

const _defaultIntro =
    'Je réponds avec des conseils validés par des professionnels de santé. '
    'Je ne remplace pas une consultation : en cas de signe inquiétant, allez '
    'au centre de santé.';

/// Assistant santé : la femme pose sa question, l'assistant renvoie une
/// réponse validée par un professionnel de santé (jamais inventée), ou
/// l'oriente vers son agent. Un signe de danger mène au signalement.
/// Chaque réponse peut être lue à haute voix, dans la langue choisie.
class AssistantPage extends StatefulWidget {
  const AssistantPage({super.key});

  @override
  State<AssistantPage> createState() => _AssistantPageState();
}

class _AssistantPageState extends State<AssistantPage> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  late final AssistantProvider _provider;

  @override
  void initState() {
    super.initState();
    _provider = context.read<AssistantProvider>();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final languages = context.read<LanguageProvider>();
      await languages.load();
      await _provider.useLanguage(languages.current);
      await _provider.loadStarters();
    });
  }

  @override
  void dispose() {
    // La lecture s'arrête quand on quitte l'écran.
    _provider.stopSpeaking();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.animateTo(
          _scroll.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _send() async {
    final text = _input.text;
    if (text.trim().length < 3) return;
    _input.clear();
    _scrollToEnd();
    await _provider.ask(text);
    _scrollToEnd();
  }

  /// Message vocal pour l'agent, enregistré dans une feuille du bas.
  Future<void> _recordVoice() async {
    final voice = await showModalBottomSheet<RecordedVoice>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _VoiceSheet(),
    );
    if (voice == null) return;
    _scrollToEnd();
    await _provider.sendVoice(voice);
    _scrollToEnd();
  }

  Future<void> _openSuggestion(FaqSuggestion s) async {
    _scrollToEnd();
    await _provider.openSuggestion(s);
    _scrollToEnd();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AssistantProvider>();
    final messages = provider.messages;
    final language = provider.language;
    // Langue changée ailleurs dans l'app (ou réglages mis à jour) : suivre.
    final appLanguage = context.watch<LanguageProvider>().current;
    if (appLanguage != language ||
        appLanguage.voix != language.voix ||
        appLanguage.nom != language.nom) {
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => _provider.useLanguage(appLanguage),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar(
        language.nom ?? 'Assistant santé',
        actions: [
          const LanguageMenuButton(),
          IconButton(
            tooltip: provider.autoRead
                ? 'Ne plus lire les réponses automatiquement'
                : 'Lire les réponses automatiquement',
            onPressed: provider.toggleAutoRead,
            icon: Icon(
              provider.autoRead
                  ? Icons.volume_up_rounded
                  : Icons.volume_off_rounded,
              color: provider.autoRead ? AppColors.primary : null,
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                children: [
                  _Intro(text: language.intro ?? _defaultIntro),
                  if (messages.isEmpty && provider.starters.isNotEmpty) ...[
                    const SectionLabel('Questions fréquentes'),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final s in provider.starters)
                          _QuestionChip(
                            text: s.question,
                            onTap: () => _openSuggestion(s),
                          ),
                      ],
                    ),
                  ],
                  for (final m in messages)
                    if (m.voice != null)
                      _UserBubble(
                        text: 'Message vocal envoyé à votre agent',
                        voice: m.voice,
                      )
                    else if (m.fromUser)
                      _UserBubble(text: m.text!)
                    else if (m.info != null)
                      Padding(
                        padding: const EdgeInsets.only(top: 12, right: 24),
                        child: SurfaceCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                m.info!,
                                style: const TextStyle(height: 1.4),
                              ),
                              ListenButton(
                                id: m.key,
                                text: m.spokenText,
                                langue: 'fr',
                              ),
                            ],
                          ),
                        ),
                      )
                    else if (m.faq != null)
                      _AnswerCard(
                        question: m.faq!.question,
                        text: m.faq!.reponse,
                        listen: ListenButton(
                          id: m.key,
                          text: m.spokenText,
                          langue: language.langue,
                        ),
                      )
                    else
                      _AssistantReply(
                        message: m,
                        feedback: provider.feedbackGiven[m.answer!.id],
                        onRate: (utile) =>
                            provider.rate(m.answer!, utile: utile),
                        onSuggestion: _openSuggestion,
                      ),
                  if (provider.isAsking)
                    const Padding(
                      padding: EdgeInsets.all(12),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: SizedBox(
                          width: 22,
                          height: 22,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                    ),
                  if (provider.errorMessage != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        provider.errorMessage!,
                        style: const TextStyle(color: AppColors.danger),
                      ),
                    ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: AppColors.border)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _input,
                      minLines: 1,
                      maxLines: 4,
                      maxLength: 500,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(
                        hintText: 'Posez votre question…',
                        counterText: '',
                        border: InputBorder.none,
                      ),
                      onSubmitted: (_) => _send(),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Message vocal pour mon agent',
                    onPressed: provider.isAsking ? null : _recordVoice,
                    icon: const Icon(
                      Icons.mic_rounded,
                      color: AppColors.primary,
                    ),
                  ),
                  IconButton(
                    tooltip: 'Envoyer',
                    onPressed: provider.isAsking ? null : _send,
                    icon: const Icon(
                      Icons.send_rounded,
                      color: AppColors.primary,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Intro extends StatelessWidget {
  const _Intro({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    color: const Color(0xFFFFF4F7),
    borderColor: const Color(0xFFF7DCE4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Icon(Icons.health_and_safety_rounded, color: AppColors.primary),
        const SizedBox(width: 10),
        Expanded(
          child: Text(text, style: const TextStyle(fontSize: 13, height: 1.4)),
        ),
      ],
    ),
  );
}

/// Question proposée en un toucher ; le texte passe à la ligne s'il est long.
class _QuestionChip extends StatelessWidget {
  const _QuestionChip({required this.text, required this.onTap});

  final String text;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: Colors.white,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
      side: const BorderSide(color: AppColors.border),
    ),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
        child: Text(
          text,
          style: const TextStyle(fontSize: 13, color: AppColors.textDark),
        ),
      ),
    ),
  );
}

class _UserBubble extends StatelessWidget {
  const _UserBubble({required this.text, this.voice});

  final String text;

  /// Durée d'un message vocal envoyé (affiché avec une icône micro).
  final Duration? voice;

  @override
  Widget build(BuildContext context) => Align(
    alignment: Alignment.centerRight,
    child: Container(
      margin: const EdgeInsets.only(top: 12, left: 48),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.primary,
        borderRadius: BorderRadius.circular(16),
      ),
      child: voice == null
          ? Text(text, style: const TextStyle(color: Colors.white))
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.mic_rounded, color: Colors.white, size: 18),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    '$text · ${voice!.inMinutes}:'
                    '${(voice!.inSeconds % 60).toString().padLeft(2, '0')}',
                    style: const TextStyle(color: Colors.white),
                  ),
                ),
              ],
            ),
    ),
  );
}

/// Feuille d'enregistrement du message vocal destiné à l'agent.
class _VoiceSheet extends StatefulWidget {
  const _VoiceSheet();

  @override
  State<_VoiceSheet> createState() => _VoiceSheetState();
}

class _VoiceSheetState extends State<_VoiceSheet> {
  RecordedVoice? _voice;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      20,
      0,
      20,
      20 + MediaQuery.of(context).viewInsets.bottom,
    ),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Message vocal pour votre agent',
          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 6),
        const Text(
          'Parlez dans votre langue. Le message est envoyé avec votre nom à '
          'votre agent communautaire (ou à l’équipe de santé), qui vous '
          'rappellera. L’assistant ne l’écoute pas.',
          style: TextStyle(color: AppColors.textMuted, height: 1.4),
        ),
        const SizedBox(height: 16),
        VoiceNoteRecorder(onChanged: (voice) => setState(() => _voice = voice)),
        const SizedBox(height: 16),
        FilledButton.icon(
          onPressed: _voice == null
              ? null
              : () => Navigator.pop(context, _voice),
          icon: const Icon(Icons.send_rounded),
          label: const Text('Envoyer à mon agent'),
          style: FilledButton.styleFrom(
            backgroundColor: AppColors.primary,
            minimumSize: const Size.fromHeight(48),
          ),
        ),
      ],
    ),
  );
}

/// Réponse validée (titre = la question de la fiche, puis le texte).
class _AnswerCard extends StatelessWidget {
  const _AnswerCard({
    required this.question,
    required this.text,
    this.listen,
    this.footer,
  });

  final String question;
  final String text;
  final Widget? listen;
  final Widget? footer;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12, right: 24),
    child: SurfaceCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            question,
            style: const TextStyle(
              fontWeight: FontWeight.w800,
              color: AppColors.textDark,
            ),
          ),
          const SizedBox(height: 6),
          Text(text, style: const TextStyle(height: 1.45)),
          if (listen != null)
            Align(alignment: Alignment.centerLeft, child: listen),
          ?footer,
        ],
      ),
    ),
  );
}

class _AssistantReply extends StatelessWidget {
  const _AssistantReply({
    required this.message,
    required this.feedback,
    required this.onRate,
    required this.onSuggestion,
  });

  final ChatMessage message;
  final bool? feedback;
  final void Function(bool utile) onRate;
  final void Function(FaqSuggestion) onSuggestion;

  AssistantAnswer get answer => message.answer!;

  @override
  Widget build(BuildContext context) {
    final rating = Padding(
      padding: const EdgeInsets.only(top: 4),
      child: feedback != null
          ? const Text(
              'Merci pour votre avis.',
              style: TextStyle(color: AppColors.textMuted, fontSize: 12),
            )
          : Row(
              children: [
                const Text(
                  'Cette réponse vous aide ?',
                  style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
                IconButton(
                  tooltip: 'Oui',
                  visualDensity: VisualDensity.compact,
                  onPressed: () => onRate(true),
                  icon: const Icon(Icons.thumb_up_alt_outlined, size: 18),
                ),
                IconButton(
                  tooltip: 'Non',
                  visualDensity: VisualDensity.compact,
                  onPressed: () => onRate(false),
                  icon: const Icon(Icons.thumb_down_alt_outlined, size: 18),
                ),
              ],
            ),
    );
    final listen = ListenButton(
      id: message.key,
      text: message.spokenText,
      langue: context.watch<AssistantProvider>().language.langue,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (answer.urgence)
          Padding(
            padding: const EdgeInsets.only(top: 12, right: 24),
            child: SurfaceCard(
              color: const Color(0xFFFFEBEE),
              borderColor: AppColors.danger.withValues(alpha: 0.4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.warning_amber_rounded,
                        color: AppColors.danger,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          answer.messageUrgence ?? '',
                          style: const TextStyle(
                            color: AppColors.danger,
                            fontWeight: FontWeight.w700,
                            height: 1.35,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const SignalerSignePage(),
                        ),
                      ),
                      icon: const Icon(Icons.campaign_rounded),
                      label: const Text('Signaler ce signe à mon agent'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.danger,
                        foregroundColor: Colors.white,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        if (answer.reponse != null)
          _AnswerCard(
            question: answer.reponse!.question,
            text: answer.reponse!.reponse,
            listen: listen,
            footer: rating,
          )
        else
          Padding(
            padding: const EdgeInsets.only(top: 12, right: 24),
            child: SurfaceCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    answer.message ?? '',
                    style: const TextStyle(height: 1.4),
                  ),
                  listen,
                ],
              ),
            ),
          ),
        if (answer.suggestions.isNotEmpty) ...[
          const Padding(
            padding: EdgeInsets.only(top: 10, bottom: 6),
            child: Text(
              'Vous cherchiez peut-être :',
              style: TextStyle(color: AppColors.textMuted, fontSize: 12),
            ),
          ),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final s in answer.suggestions)
                _QuestionChip(text: s.question, onTap: () => onSuggestion(s)),
            ],
          ),
        ],
      ],
    );
  }
}
