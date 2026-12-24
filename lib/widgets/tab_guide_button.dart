import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../features/lecture/data/tab_guide_repository.dart';
import '../features/lecture/providers/read_aloud_provider.dart';
import '../features/lecture/providers/tab_guide_provider.dart';
import 'listen_button.dart';

/// Haut-parleur « Comment ça marche ? » en haut d'un écran : lit à haute
/// voix son explication, dans la langue choisie si l'équipe l'a traduite
/// (sinon en français, voir [TabGuideProvider]). Pastille colorée pour être
/// repérée facilement ; un second toucher arrête la lecture.
class TabGuideButton extends StatelessWidget {
  const TabGuideButton({
    super.key,
    required this.onglet,
    // Rose d'accent : identique en clair et en sombre.
    this.color = const Color(0xFFF34D68),
  });

  /// Écran expliqué : `accueil`, `cpn`, `vaccins`, `contractions`, `plus`,
  /// `signalement` (mêmes clés que l'API et l'admin-web).
  final String onglet;
  final Color color;

  /// Enregistrement s'il y en a un, sinon (ou s'il ne se lit pas, hors
  /// ligne...) le texte par la voix de synthèse.
  Future<void> _toggle(
    BuildContext context,
    String id,
    TabGuideText guide,
  ) async {
    final audio = guide.audio;
    if (audio != null) {
      final messenger = ScaffoldMessenger.maybeOf(context);
      if (await context.read<ReadAloudProvider>().toggleAudio(id, audio)) {
        return;
      }
      if (!context.mounted) return;
      messenger?.showSnackBar(
        const SnackBar(
          content: Text(
            'L’enregistrement n’a pas pu être lu (connexion ?). '
            'Lecture du texte à la place.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
    await ListenButton.toggle(context, id, guide.texte, guide.langue);
  }

  @override
  Widget build(BuildContext context) {
    final id = 'guide:$onglet';
    final guide = context.watch<TabGuideProvider>().guide(onglet);
    final speaking = context.watch<ReadAloudProvider>().isSpeaking(id);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2),
      child: Material(
        color: speaking ? color : color.withValues(alpha: 0.12),
        shape: const CircleBorder(),
        child: Tooltip(
          message: speaking ? 'Arrêter l’explication' : 'Comment ça marche ?',
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: () => _toggle(context, id, guide),
            // 48 px : zone tactile minimale d'Android (WCAG, test d'accessibilité).
            child: SizedBox(
              width: 48,
              height: 48,
              child: Icon(
                speaking ? Icons.stop_rounded : Icons.volume_up_rounded,
                size: 22,
                color: speaking ? Colors.white : color,
                semanticLabel: speaking
                    ? 'Arrêter l’explication'
                    : 'Écouter comment fonctionne cette page',
              ),
            ),
          ),
        ),
      ),
    );
  }
}
