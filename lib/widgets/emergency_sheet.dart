import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../core/theme/palette.dart';
import '../features/alertes/screens/danger_signs_page.dart';
import '../features/auth/providers/auth_provider.dart';
import 'feature_ui.dart';

/// « Urgence / Besoin d'aide » : que faire tout de suite, signaler un signe
/// de danger à son agent, et le numéro de l'agent qui la suit.
void showEmergencySheet(BuildContext context) {
  context.read<AuthProvider>().loadAgent();
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (_) => const _EmergencySheet(),
  );
}

class _EmergencySheet extends StatelessWidget {
  const _EmergencySheet();

  @override
  Widget build(BuildContext context) {
    final agent = context.watch<AuthProvider>().agent;
    final phone = agent?.phone;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.border,
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Urgence / Besoin d’aide',
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.textDark,
              ),
            ),
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.danger.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.local_hospital_rounded, color: AppColors.danger),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Saignement, convulsions, forte fièvre, maux de tête '
                      'violents, bébé qui ne bouge plus : allez tout de suite '
                      'au centre de santé le plus proche, sans attendre.',
                      style: TextStyle(
                        color: AppColors.textDark,
                        height: 1.4,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            SurfaceCard(
              onTap: () {
                Navigator.pop(context);
                Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => const DangerSignsPage(),
                  ),
                );
              },
              child: Row(
                children: [
                  Icon(Icons.warning_amber_rounded, color: AppColors.danger),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Signes de danger et signaler à mon agent',
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: AppColors.textDark,
                      ),
                    ),
                  ),
                  Icon(Icons.chevron_right_rounded, color: AppColors.textMuted),
                ],
              ),
            ),
            const SizedBox(height: 12),
            SurfaceCard(
              child: Row(
                children: [
                  Icon(Icons.support_agent_rounded, color: AppColors.primary),
                  const SizedBox(width: 12),
                  Expanded(
                    child: agent == null
                        ? Text(
                            'Aucun agent communautaire ne vous suit encore. '
                            'Rapprochez-vous de votre centre de santé.',
                            style: TextStyle(
                              color: AppColors.textMuted,
                              height: 1.35,
                            ),
                          )
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Mon agent : ${agent.name}',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.textDark,
                                ),
                              ),
                              if (phone != null) ...[
                                const SizedBox(height: 4),
                                SelectableText(
                                  phone,
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.primary,
                                  ),
                                ),
                              ],
                            ],
                          ),
                  ),
                  if (phone != null)
                    IconButton(
                      tooltip: 'Copier le numéro',
                      icon: Icon(Icons.copy_rounded, color: AppColors.primary),
                      onPressed: () {
                        Clipboard.setData(ClipboardData(text: phone));
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text(
                              'Numéro copié : collez-le dans le téléphone.',
                            ),
                          ),
                        );
                      },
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
