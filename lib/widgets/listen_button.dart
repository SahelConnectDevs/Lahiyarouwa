import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../features/langues/providers/language_provider.dart';
import '../features/lecture/providers/read_aloud_provider.dart';
import 'feature_ui.dart';

/// Bouton « Écouter » / « Arrêter » : lit [text] à haute voix avec la voix
/// de [langue] (langue du contenu ; par défaut celle choisie dans l'app).
/// Un texte écrit seulement en français passe `langue: 'fr'`.
class ListenButton extends StatelessWidget {
  const ListenButton({
    super.key,
    required this.id,
    required this.text,
    this.langue,
    this.compact = false,
  });

  /// Identifiant unique du texte (un seul texte lu à la fois dans l'app).
  final String id;
  final String text;
  final String? langue;

  /// Icône seule (dans une liste serrée).
  final bool compact;

  Future<void> _toggle(BuildContext context) =>
      toggle(context, id, text, langue);

  /// Lance ou arrête la lecture de [text] ; affiche l'erreur éventuelle
  /// (voix absente du téléphone...). Partagé avec [TabGuideButton].
  static Future<void> toggle(
    BuildContext context,
    String id,
    String text,
    String? langue,
  ) async {
    final read = context.read<ReadAloudProvider>();
    final language = context.read<LanguageProvider>().byCode(langue);
    final messenger = ScaffoldMessenger.maybeOf(context);
    final error = await read.toggle(id, text, language);
    if (error != null) {
      messenger?.showSnackBar(
        SnackBar(content: Text(error), behavior: SnackBarBehavior.floating),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final speaking = context.watch<ReadAloudProvider>().isSpeaking(id);
    final icon = Icon(
      speaking ? Icons.stop_circle_outlined : Icons.volume_up_rounded,
      size: 20,
    );
    final label = speaking ? 'Arrêter' : 'Écouter';
    if (compact) {
      // Pas de densité compacte : zone tactile de 48 × 48 (accessibilité).
      return IconButton(
        tooltip: label,
        color: AppColors.primaryText,
        onPressed: () => _toggle(context),
        icon: icon,
      );
    }
    return TextButton.icon(
      onPressed: () => _toggle(context),
      style: TextButton.styleFrom(
        foregroundColor: AppColors.primaryText,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        // Zone tactile de 48 px de haut au moins (accessibilité).
        minimumSize: const Size(48, 48),
      ),
      icon: icon,
      label: Text(label),
    );
  }
}
