import 'package:flutter/material.dart';

import '../../../view/contraction_page.dart' show SignalerSignePage;
import '../../../widgets/feature_ui.dart';
import '../../../widgets/listen_button.dart';
import '../../../core/theme/palette.dart';

/// « Signes de danger » (Plus › Santé & assistance) : quand consulter sans
/// attendre, pendant la grossesse et pour le nouveau-né, avec un accès
/// direct au signalement transmis à l'équipe et à l'agent communautaire.
class DangerSignsPage extends StatelessWidget {
  const DangerSignsPage({super.key});

  static const _grossesse = [
    (Icons.water_drop_rounded, 'Saignement par le vagin'),
    (Icons.flash_on_rounded, 'Convulsions ou perte de connaissance'),
    (Icons.visibility_off_rounded, 'Forts maux de tête ou vision trouble'),
    (Icons.thermostat_rounded, 'Forte fièvre'),
    (Icons.sick_rounded, 'Douleur forte au ventre'),
    (Icons.waves_rounded, 'Perte de liquide (poche des eaux)'),
    (Icons.child_care_rounded, 'Le bébé bouge moins ou ne bouge plus'),
    (Icons.air_rounded, 'Respiration difficile'),
    (Icons.back_hand_rounded, 'Visage, mains ou pieds très gonflés'),
  ];

  static const _bebe = [
    (Icons.no_food_rounded, 'Ne tète plus ou refuse le sein'),
    (Icons.flash_on_rounded, 'Convulsions'),
    (Icons.thermostat_rounded, 'Fièvre, ou corps trop froid'),
    (Icons.air_rounded, 'Respire vite ou avec difficulté'),
    (Icons.wb_sunny_rounded, 'Peau jaune, surtout paumes et plantes des pieds'),
    (Icons.healing_rounded, 'Cordon rouge, qui sent mauvais ou avec du pus'),
    (Icons.bedtime_rounded, 'Très mou, difficile à réveiller'),
  ];

  void _report(BuildContext context) => Navigator.push(
    context,
    MaterialPageRoute<void>(builder: (_) => const SignalerSignePage()),
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: AppColors.background,
    appBar: featureAppBar('Signes de danger'),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
      children: [
        SurfaceCard(
          color: Palette.bg(0xFFFFEBEE),
          borderColor: AppColors.danger.withValues(alpha: 0.35),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.warning_amber_rounded, color: AppColors.danger),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Un de ces signes ? N’attendez pas.',
                      style: TextStyle(
                        color: AppColors.danger,
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'Allez tout de suite au centre de santé le plus proche. Vous '
                'pouvez aussi le signaler ici : l’équipe et votre agent '
                'communautaire seront prévenus pour vous rappeler.',
                style: TextStyle(height: 1.4, fontSize: 13),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () => _report(context),
                  icon: const Icon(Icons.campaign_rounded),
                  label: const Text('Signaler un signe à mon agent'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.danger,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                ),
              ),
            ],
          ),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: ListenButton(
            id: 'signes-danger',
            langue: 'fr',
            text:
                'Signes de danger. Si vous avez un de ces signes, allez tout '
                'de suite au centre de santé. Pendant la grossesse : '
                '${_grossesse.map((s) => s.$2).join('. ')}. Chez le '
                'nouveau-né : ${_bebe.map((s) => s.$2).join('. ')}.',
          ),
        ),
        const SectionLabel('Pendant la grossesse'),
        _SignList(signs: _grossesse),
        const SectionLabel('Chez le nouveau-né'),
        _SignList(signs: _bebe),
        const SizedBox(height: 16),
        Text(
          'Cette liste aide à repérer les situations urgentes ; elle ne '
          'remplace pas l’avis d’un professionnel de santé.',
          textAlign: TextAlign.center,
          style: TextStyle(color: AppColors.textMuted, fontSize: 12),
        ),
      ],
    ),
  );
}

class _SignList extends StatelessWidget {
  const _SignList({required this.signs});

  final List<(IconData, String)> signs;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    child: Column(
      children: [
        for (final (index, (icon, label)) in signs.indexed) ...[
          if (index > 0) Divider(height: 1, color: AppColors.border),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Row(
              children: [
                Icon(icon, size: 20, color: AppColors.danger),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(label, style: const TextStyle(fontSize: 13.5)),
                ),
              ],
            ),
          ),
        ],
      ],
    ),
  );
}
