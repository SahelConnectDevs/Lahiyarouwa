import 'package:flutter/material.dart';

import '../core/theme/palette.dart';
import '../features/alertes/screens/danger_signs_page.dart';
import '../view/plus_page.dart';
import 'emergency_sheet.dart';
import 'settings_dialogs.dart';

/// Menu latéral de l'accueil : sécurité (signes de danger, urgence) et
/// réglages (onglet « Plus », langue, apparence).
class DrawerWidget extends StatelessWidget {
  const DrawerWidget({super.key, this.onOpenSettings});

  /// Ouvre l'onglet « Plus » (paramètres). Sans lui, la page est empilée.
  final VoidCallback? onOpenSettings;

  static Color get primary => Palette.c(0xFFD81B60);
  static Color get danger => Palette.c(0xFFE53935);
  static Color get textDark => Palette.c(0xFF292929);
  static Color get textMuted => Palette.c(0xFF777777);
  static Color get background => Palette.c(0xFFFFFBFC);

  /// Ferme le menu puis lance [action] avec un contexte qui reste valide
  /// (celui du Navigator : le menu, lui, disparaît).
  void _closeThen(BuildContext context, void Function(BuildContext) action) {
    final navigator = Navigator.of(context);
    navigator.pop();
    action(navigator.context);
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      width: MediaQuery.of(context).size.width * 0.82,
      backgroundColor: background,
      child: SafeArea(
        child: Column(
          children: [
            // =========================================================
            // HEADER
            // =========================================================
            Container(
              width: double.infinity,
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [Palette.bg(0xFFD81B60), Palette.bg(0xFFF34D68)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.only(
                  bottomRight: Radius.circular(30),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    height: 58,
                    width: 58,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.18),
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.55),
                        width: 2,
                      ),
                    ),
                    child: const Icon(
                      Icons.favorite_rounded,
                      color: Colors.white,
                      size: 30,
                    ),
                  ),

                  const SizedBox(width: 14),

                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Lahiya Ouwa',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        SizedBox(height: 3),
                        Text(
                          'Santé maternelle et infantile',
                          style: TextStyle(
                            color: Colors.white70,
                            fontSize: 11.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // =========================================================
            // CONTENT
            // =========================================================
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(14, 18, 14, 10),
                children: [
                  _sectionTitle('SÉCURITÉ'),

                  _menuItem(
                    icon: Icons.warning_amber_rounded,
                    title: 'Signes de danger',
                    subtitle: 'Situations nécessitant une attention',
                    color: danger,
                    onTap: () => _closeThen(
                      context,
                      (ctx) => Navigator.push(
                        ctx,
                        MaterialPageRoute<void>(
                          builder: (_) => const DangerSignsPage(),
                        ),
                      ),
                    ),
                  ),

                  _menuItem(
                    icon: Icons.emergency_rounded,
                    title: 'Urgence / Besoin d’aide',
                    subtitle: 'Contacts et assistance rapide',
                    color: danger,
                    onTap: () => _closeThen(context, showEmergencySheet),
                  ),

                  const SizedBox(height: 18),

                  _sectionTitle('PARAMÈTRES'),

                  _menuItem(
                    icon: Icons.settings_rounded,
                    title: 'Paramètres',
                    subtitle: 'Gérer les préférences de l’application',
                    color: primary,
                    onTap: () => _closeThen(context, (ctx) {
                      if (onOpenSettings != null) {
                        onOpenSettings!();
                      } else {
                        Navigator.push(
                          ctx,
                          MaterialPageRoute<void>(
                            builder: (_) => const PlusPage(),
                          ),
                        );
                      }
                    }),
                  ),

                  _menuItem(
                    icon: Icons.language_rounded,
                    title: 'Langue',
                    subtitle: 'Français, Hausa, Zarma',
                    color: Colors.blue,
                    onTap: () => _closeThen(context, showLanguageDialog),
                  ),

                  _menuItem(
                    icon: Icons.palette_rounded,
                    title: 'Apparence',
                    subtitle: 'Clair, sombre ou système',
                    color: Colors.deepPurple,
                    onTap: () => _closeThen(context, showThemeDialog),
                  ),

                  const SizedBox(height: 18),

                  // ===================================================
                  // INFO
                  // ===================================================
                  Container(
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Palette.surface,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: Colors.grey.withValues(alpha: 0.10),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          height: 42,
                          width: 42,
                          decoration: BoxDecoration(
                            color: primary.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(13),
                          ),
                          child: Icon(Icons.favorite_rounded, color: primary),
                        ),

                        const SizedBox(width: 12),

                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Prenez soin de vous',
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  color: textDark,
                                  fontSize: 13,
                                ),
                              ),
                              SizedBox(height: 3),
                              Text(
                                'Lahiya Ouwa vous accompagne pendant votre grossesse.',
                                style: TextStyle(
                                  color: textMuted,
                                  fontSize: 10.5,
                                  height: 1.35,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // =========================================================
            // FOOTER
            // =========================================================
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 18),
              child: Column(
                children: [
                  Divider(color: Colors.grey.withValues(alpha: 0.15)),
                  const SizedBox(height: 8),
                  Text(
                    'Lahiya Ouwa',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: textDark,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Powered by SAHELCONNECT',
                    style: TextStyle(fontSize: 9.5, color: textMuted),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Version 1.0.0',
                    style: TextStyle(fontSize: 9, color: textMuted),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ===============================================================
  // TITRE SECTION
  // ===============================================================

  Widget _sectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 0, 10, 8),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w800,
          letterSpacing: 1.1,
          color: textMuted,
        ),
      ),
    );
  }

  // ===============================================================
  // ITEM
  // ===============================================================

  Widget _menuItem({
    required IconData icon,
    required String title,
    required String subtitle,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 5),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(17),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(17),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 10),
            child: Row(
              children: [
                Container(
                  height: 44,
                  width: 44,
                  decoration: BoxDecoration(
                    color: color.withValues(alpha: 0.09),
                    borderRadius: BorderRadius.circular(13),
                  ),
                  child: Icon(icon, color: color, size: 22),
                ),

                const SizedBox(width: 13),

                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: textDark,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 10.5, color: textMuted),
                      ),
                    ],
                  ),
                ),

                Icon(
                  Icons.chevron_right_rounded,
                  size: 20,
                  color: Palette.fg(0xFF666670),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
