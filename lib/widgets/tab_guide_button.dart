import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../features/lecture/providers/read_aloud_provider.dart';
import 'listen_button.dart';

/// Haut-parleur « Comment ça marche ? » en haut d'un onglet : lit à haute
/// voix l'explication de l'écran ([TabGuides]). Pastille colorée pour être
/// repérée facilement ; un second toucher arrête la lecture.
class TabGuideButton extends StatelessWidget {
  const TabGuideButton({
    super.key,
    required this.id,
    required this.text,
    this.color = const Color(0xFFF34D68),
  });

  /// Identifiant de la lecture (`guide:<onglet>`).
  final String id;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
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
            onTap: () => ListenButton.toggle(context, id, text, 'fr'),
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
