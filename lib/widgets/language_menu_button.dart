import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../features/langues/data/models/app_language.dart';
import '../features/langues/providers/language_provider.dart';

/// Choix de la langue des contenus et de la lecture à haute voix (barre du
/// haut des écrans). Les langues que l'équipe n'a pas encore activées dans
/// l'admin-web apparaissent grisées. Le changement vaut pour toute l'app.
class LanguageMenuButton extends StatelessWidget {
  const LanguageMenuButton({super.key});

  @override
  Widget build(BuildContext context) {
    final langs = context.watch<LanguageProvider>();
    final active = {for (final l in langs.languages) l.langue: l};
    return PopupMenuButton<String>(
      tooltip: 'Langue',
      initialValue: langs.current.langue,
      onSelected: (code) {
        final language = active[code];
        if (language != null) langs.setLanguage(language);
      },
      itemBuilder: (_) => [
        for (final entry in AppLanguage.libelles.entries)
          PopupMenuItem(
            value: entry.key,
            enabled: active.containsKey(entry.key),
            child: Row(
              children: [
                SizedBox(
                  width: 24,
                  child: entry.key == langs.current.langue
                      ? const Icon(Icons.check, size: 18)
                      : null,
                ),
                Text(
                  active.containsKey(entry.key)
                      ? entry.value
                      : '${entry.value} (bientôt)',
                ),
              ],
            ),
          ),
      ],
      // Hauteur minimale de 48 px : zone tactile d'Android (accessibilité).
      child: Container(
        constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.translate_rounded, size: 20),
            const SizedBox(width: 4),
            Text(
              langs.current.langue.toUpperCase(),
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}
