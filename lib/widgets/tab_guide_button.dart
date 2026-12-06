import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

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
    this.color = const Color(0xFFF34D68),
  });

  /// Écran expliqué : `accueil`, `cpn`, `vaccins`, `contractions`, `plus`,
  /// `signalement` (mêmes clés que l'API et l'admin-web).
  final String onglet;
  final Color color;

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
            onTap: () =>
                ListenButton.toggle(context, id, guide.texte, guide.langue),
            child: SizedBox(
              width: 40,
              height: 40,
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
