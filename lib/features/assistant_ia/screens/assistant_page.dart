import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../view/contraction_page.dart' show SignalerSignePage;
import '../../../widgets/feature_ui.dart';
import '../data/models/assistant_models.dart';
import '../providers/assistant_provider.dart';

/// Assistant santé : la femme pose sa question, l'assistant renvoie une
/// réponse validée par un professionnel de santé (jamais inventée), ou
/// l'oriente vers son agent. Un signe de danger mène au signalement.
class AssistantPage extends StatefulWidget {
  const AssistantPage({super.key});

  @override
  State<AssistantPage> createState() => _AssistantPageState();
}

class _AssistantPageState extends State<AssistantPage> {
  final _input = TextEditingController();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<AssistantProvider>().loadStarters(),
    );
  }

  @override
  void dispose() {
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
    final provider = context.read<AssistantProvider>();
    _scrollToEnd();
    await provider.ask(text);
    _scrollToEnd();
  }

  Future<void> _openSuggestion(FaqSuggestion s) async {
    final provider = context.read<AssistantProvider>();
    _scrollToEnd();
    await provider.openSuggestion(s);
    _scrollToEnd();
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<AssistantProvider>();
    final messages = provider.messages;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Assistant santé'),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                children: [
                  const _Intro(),
                  if (messages.isEmpty && provider.starters.isNotEmpty) ...[
                    const SectionLabel('Questions fréquentes'),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final s in provider.starters)
                          ActionChip(
                            label: Text(s.question),
                            backgroundColor: Colors.white,
                            side: const BorderSide(color: AppColors.border),
                            onPressed: () => _openSuggestion(s),
                          ),
                      ],
                    ),
                  ],
                  for (final m in messages)
                    if (m.fromUser)
                      _UserBubble(text: m.text!)
                    else if (m.faq != null)
                      _AnswerCard(
                        question: m.faq!.question,
                        text: m.faq!.reponse,
                      )
                    else
                      _AssistantReply(
                        answer: m.answer!,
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
  const _Intro();

  @override
  Widget build(BuildContext context) => const SurfaceCard(
    color: Color(0xFFFFF4F7),
    borderColor: Color(0xFFF7DCE4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.health_and_safety_rounded, color: AppColors.primary),
        SizedBox(width: 10),
        Expanded(
          child: Text(
            'Je réponds avec des conseils validés par des professionnels de '
            'santé. Je ne remplace pas une consultation : en cas de signe '
            'inquiétant, allez au centre de santé.',
            style: TextStyle(fontSize: 12.5, height: 1.4),
          ),
        ),
      ],
    ),
  );
}

class _UserBubble extends StatelessWidget {
  const _UserBubble({required this.text});

  final String text;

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
      child: Text(text, style: const TextStyle(color: Colors.white)),
    ),
  );
}

/// Réponse validée (titre = la question de la fiche, puis le texte).
class _AnswerCard extends StatelessWidget {
  const _AnswerCard({required this.question, required this.text, this.footer});

  final String question;
  final String text;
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
          ?footer,
        ],
      ),
    ),
  );
}

class _AssistantReply extends StatelessWidget {
  const _AssistantReply({
    required this.answer,
    required this.feedback,
    required this.onRate,
    required this.onSuggestion,
  });

  final AssistantAnswer answer;
  final bool? feedback;
  final void Function(bool utile) onRate;
  final void Function(FaqSuggestion) onSuggestion;

  @override
  Widget build(BuildContext context) {
    final rating = Padding(
      padding: const EdgeInsets.only(top: 8),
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
            footer: rating,
          )
        else
          Padding(
            padding: const EdgeInsets.only(top: 12, right: 24),
            child: SurfaceCard(
              child: Text(
                answer.message ?? '',
                style: const TextStyle(height: 1.4),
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
                ActionChip(
                  label: Text(s.question),
                  backgroundColor: Colors.white,
                  side: const BorderSide(color: AppColors.border),
                  onPressed: () => onSuggestion(s),
                ),
            ],
          ),
        ],
      ],
    );
  }
}
