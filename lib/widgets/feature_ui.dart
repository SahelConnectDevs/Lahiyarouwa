import 'package:flutter/material.dart';
import '../core/theme/palette.dart';
import 'app_loader.dart';

/// Couleurs et briques d'interface partagées par les écrans des features
/// (enfants, planification familiale, rappels), dans le style de l'app.
class AppColors {
  AppColors._();

  static Color get primary => Palette.c(0xFFD81B60);

  /// Rose de la marque employé comme texte ou icône (éclairci en sombre
  /// pour rester lisible, voir `Palette.fg`).
  static Color get primaryText => Palette.fg(0xFFD81B60);
  static Color get pink => Palette.c(0xFFF34D68);
  static Color get background => Palette.c(0xFFFFFBFC);
  static Color get border => Palette.c(0xFFF1E7EA);
  static Color get textDark => Palette.c(0xFF25242A);
  // 4,7:1 au moins sur les fonds clairs et rosés (WCAG AA) ; était 0xFF777780.
  static Color get textMuted => Palette.c(0xFF666670);
  static Color get success => Palette.c(0xFF278451);
  static Color get warning => Palette.c(0xFFE58A2B);
  static Color get danger => Palette.c(0xFFC62828);
}

/// En-tête de page blanc, titre centré.
PreferredSizeWidget featureAppBar(String title, {List<Widget>? actions}) =>
    AppBar(
      backgroundColor: Palette.surface,
      surfaceTintColor: Palette.surface,
      elevation: 0,
      centerTitle: true,
      foregroundColor: AppColors.textDark,
      title: Text(
        title,
        style: TextStyle(
          color: AppColors.textDark,
          fontSize: 17,
          fontWeight: FontWeight.w800,
        ),
      ),
      actions: actions,
    );

/// Carte blanche bordée, utilisée pour chaque bloc d'information.
class SurfaceCard extends StatelessWidget {
  const SurfaceCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(14),
    this.color,
    this.borderColor,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;

  /// Fond de la carte (par défaut la surface du thème, blanche en clair).
  final Color? color;

  /// Bordure (par défaut [AppColors.border]).
  final Color? borderColor;

  @override
  Widget build(BuildContext context) => Material(
    color: color ?? Palette.surface,
    borderRadius: BorderRadius.circular(18),
    child: InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: borderColor ?? AppColors.border),
        ),
        child: child,
      ),
    ),
  );
}

/// Pastille de statut (« Fait », « En retard », « À venir »...).
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      label,
      style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
    ),
  );
}

/// Titre de section dans une liste.
class SectionLabel extends StatelessWidget {
  const SectionLabel(this.title, {super.key});

  final String title;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(4, 20, 4, 10),
    child: Text(
      title,
      style: TextStyle(
        color: AppColors.textDark,
        fontSize: 14,
        fontWeight: FontWeight.w800,
      ),
    ),
  );
}

/// Message centré quand une liste est vide.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.action,
  });

  final IconData icon;
  final String title;
  final String message;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 12),
    child: Column(
      children: [
        Container(
          width: 64,
          height: 64,
          decoration: BoxDecoration(
            color: Palette.bg(0xFFFFE7EF),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: AppColors.primary, size: 30),
        ),
        const SizedBox(height: 14),
        Text(
          title,
          textAlign: TextAlign.center,
          style: TextStyle(
            color: AppColors.textDark,
            fontSize: 15,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          message,
          textAlign: TextAlign.center,
          style: TextStyle(
            color: AppColors.textMuted,
            fontSize: 13,
            height: 1.4,
          ),
        ),
        if (action != null) ...[const SizedBox(height: 16), action!],
      ],
    ),
  );
}

/// Erreur de chargement avec bouton « Réessayer ».
class LoadErrorView extends StatelessWidget {
  const LoadErrorView({super.key, this.message, required this.onRetry});

  final String? message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => EmptyState(
    icon: Icons.wifi_off_rounded,
    title: 'Chargement impossible',
    message: message ?? 'Vérifiez votre connexion puis réessayez.',
    action: OutlinedButton.icon(
      onPressed: onRetry,
      icon: const Icon(Icons.refresh_rounded),
      label: const Text('Réessayer'),
      style: OutlinedButton.styleFrom(foregroundColor: AppColors.primary),
    ),
  );
}

/// Bouton principal plein, largeur totale.
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.loading = false,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: double.infinity,
    height: 50,
    child: ElevatedButton.icon(
      onPressed: loading ? null : onPressed,
      icon: loading
          ? const AppLoader(size: 22, color: Colors.white)
          : Icon(icon ?? Icons.check_rounded),
      label: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        disabledBackgroundColor: AppColors.primary.withValues(alpha: 0.5),
        disabledForegroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
  );
}

/// Affiche un message en bas de l'écran.
void showFeatureSnack(ScaffoldMessengerState messenger, String message) =>
    messenger.showSnackBar(
      SnackBar(behavior: SnackBarBehavior.floating, content: Text(message)),
    );

/// Sélecteur de date passée (aujourd'hui au plus tard).
Future<DateTime?> pickPastDate(
  BuildContext context, {
  required String helpText,
  DateTime? initialDate,
  DateTime? firstDate,
}) {
  final now = DateTime.now();
  final first = firstDate ?? DateTime(now.year - 6);
  var initial = initialDate ?? now;
  if (initial.isAfter(now)) initial = now;
  if (initial.isBefore(first)) initial = first;
  return showDatePicker(
    context: context,
    helpText: helpText,
    initialDate: initial,
    firstDate: first,
    lastDate: now,
  );
}
