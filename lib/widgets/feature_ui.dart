import 'package:flutter/material.dart';

/// Couleurs et briques d'interface partagées par les écrans des features
/// (enfants, planification familiale, rappels), dans le style de l'app.
class AppColors {
  AppColors._();

  static const primary = Color(0xFFD81B60);
  static const pink = Color(0xFFF34D68);
  static const background = Color(0xFFFFFBFC);
  static const border = Color(0xFFF1E7EA);
  static const textDark = Color(0xFF25242A);
  static const textMuted = Color(0xFF777780);
  static const success = Color(0xFF278451);
  static const warning = Color(0xFFE58A2B);
  static const danger = Color(0xFFC62828);
}

/// En-tête de page blanc, titre centré.
PreferredSizeWidget featureAppBar(String title, {List<Widget>? actions}) =>
    AppBar(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.white,
      elevation: 0,
      centerTitle: true,
      foregroundColor: AppColors.textDark,
      title: Text(
        title,
        style: const TextStyle(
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
    this.color = Colors.white,
    this.borderColor = AppColors.border,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final Color color;
  final Color borderColor;

  @override
  Widget build(BuildContext context) => Material(
    color: color,
    borderRadius: BorderRadius.circular(18),
    child: InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: borderColor),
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
      style: const TextStyle(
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
          decoration: const BoxDecoration(
            color: Color(0xFFFFE7EF),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: AppColors.primary, size: 30),
        ),
        const SizedBox(height: 14),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: AppColors.textDark,
            fontSize: 15,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          message,
          textAlign: TextAlign.center,
          style: const TextStyle(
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
          ? const SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: Colors.white,
              ),
            )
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
