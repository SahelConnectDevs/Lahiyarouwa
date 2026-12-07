import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../features/apparence/providers/theme_provider.dart';
import '../features/langues/data/models/app_language.dart';
import '../features/langues/providers/language_provider.dart';
import 'feature_ui.dart';

/// Choix de la langue des contenus et de la lecture (« Plus » et menu
/// latéral). Les langues que l'équipe n'a pas encore activées sont grisées.
void showLanguageDialog(BuildContext context) {
  // Liste à jour : une langue a pu être activée depuis l'ouverture de l'app.
  context.read<LanguageProvider>().refresh();
  showDialog<void>(
    context: context,
    builder: (context) {
      // Reconstruite quand la liste des langues arrive.
      final languages = context.watch<LanguageProvider>();
      final active = {for (final l in languages.languages) l.langue: l};
      return AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text(
          'Langue des contenus et de la lecture',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final entry in AppLanguage.libelles.entries)
              ChoiceOption(
                title: active.containsKey(entry.key)
                    ? entry.value
                    : '${entry.value} (bientôt)',
                selected: languages.current.langue == entry.key,
                onTap: active.containsKey(entry.key)
                    ? () {
                        languages.setLanguage(active[entry.key]!);
                        Navigator.pop(context);
                      }
                    : null,
              ),
            const SizedBox(height: 8),
            Text(
              'Les conseils, fiches et réponses de l’assistant traduits par '
              'l’équipe s’affichent et se lisent dans cette langue ; les '
              'autres restent en français.',
              style: TextStyle(
                fontSize: 12,
                color: AppColors.textMuted,
                height: 1.4,
              ),
            ),
          ],
        ),
      );
    },
  );
}

/// Choix du thème : clair, sombre ou celui du téléphone.
void showThemeDialog(BuildContext context) {
  showDialog<void>(
    context: context,
    builder: (context) {
      final themes = context.watch<ThemeProvider>();
      Widget option(ThemeMode mode, IconData icon) => ChoiceOption(
        title: ThemeProvider.labelOf(mode),
        icon: icon,
        selected: themes.mode == mode,
        onTap: () {
          Navigator.pop(context);
          themes.setMode(mode);
        },
      );
      return AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text(
          'Apparence',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            option(ThemeMode.light, Icons.light_mode_rounded),
            option(ThemeMode.dark, Icons.dark_mode_rounded),
            option(ThemeMode.system, Icons.settings_suggest_rounded),
          ],
        ),
      );
    },
  );
}

/// Ligne d'un choix unique dans une fenêtre de réglage.
class ChoiceOption extends StatelessWidget {
  const ChoiceOption({
    super.key,
    required this.title,
    required this.selected,
    required this.onTap,
    this.icon,
  });

  final String title;
  final bool selected;

  /// null : option indisponible (grisée).
  final VoidCallback? onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      onTap: onTap,
      enabled: onTap != null,
      leading: Icon(
        icon ??
            (selected ? Icons.radio_button_checked : Icons.radio_button_off),
        color: selected ? AppColors.primary : AppColors.textMuted,
      ),
      title: Text(title),
      trailing: selected
          ? Icon(Icons.check_rounded, color: AppColors.primary)
          : null,
    );
  }
}
