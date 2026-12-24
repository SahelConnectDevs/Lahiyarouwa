import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:provider/provider.dart';

import '../features/grossesse/data/models/pregnancy_model.dart';
import '../features/grossesse/providers/grossesse_provider.dart';
import 'listen_button.dart';
import '../core/theme/palette.dart';

/// Part de la grossesse déjà faite (0 à 1), de la DDR au terme prévu.
double pregnancyProgress(PregnancyModel pregnancy) {
  final done = pregnancy.semaine * 7 + pregnancy.jour;
  final total = done + pregnancy.joursRestants;
  if (total <= 0) return 0;
  return (done / total).clamp(0.0, 1.0);
}

/// « 1ᵉʳ trimestre », « 2ᵉ trimestre », « 3ᵉ trimestre ».
String trimestreLabel(int trimestre) =>
    trimestre <= 1 ? '1ᵉʳ trimestre' : '$trimestreᵉ trimestre';

/// Onglet « Maman » : progression de la grossesse en cours (anneau) et
/// changements fréquents du corps pendant la grossesse.
class TabMamanWidget extends StatelessWidget {
  const TabMamanWidget({super.key});

  @override
  Widget build(BuildContext context) {
    final pregnancy = context.watch<GrossesseProvider>().pregnancy;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Image

          // Progression (seulement avec une grossesse enregistrée)
          if (pregnancy == null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Palette.surface,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Text(
                'Indiquez la date de vos dernières règles depuis l’accueil pour '
                'suivre la progression de votre grossesse.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Palette.fg(0xFF55515A), height: 1.4),
              ),
            )
          else
            _Progression(pregnancy: pregnancy),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: SizedBox(
              width: double.infinity,
              height: 230,
              child: Image.asset('assets/fem1.png', fit: BoxFit.cover),
            ),
          ),

          const SizedBox(height: 20),

          Row(
            children: [
              Expanded(
                child: Text(
                  'Les changements cette semaine',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: Palette.fg(0xFFD81B60),
                  ),
                ),
              ),
              ListenButton(
                id: 'maman:changements',
                langue: 'fr',
                text:
                    'Les changements cette semaine. '
                    '${changements.map((c) => c.texte).join(' ')} '
                    'Ces changements peuvent varier d’une femme à l’autre.',
              ),
            ],
          ),

          const SizedBox(height: 10),
          ListView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: changements.length,
            itemBuilder: (context, index) {
              final item = changements[index];

              return Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 7),
                padding: const EdgeInsets.all(11),
                decoration: BoxDecoration(
                  color: Palette.surface,
                  borderRadius: BorderRadius.circular(15),
                  border: Border.all(color: Palette.bg(0xFFFFE0EA)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: Palette.bg(0xFFFFE6EF),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        item.icon,
                        size: 19,
                        color: Palette.fg(0xFFFF2D6F),
                      ),
                    ),

                    const SizedBox(width: 10),

                    Expanded(
                      child: Text(
                        item.texte,
                        style: TextStyle(
                          fontSize: 12,
                          color: Palette.fg(0xFF55515A),
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(height: 8),

          _box(
            'Bon à savoir',
            'Ces changements peuvent varier d’une femme à l’autre. '
                'Chaque grossesse est unique.',
          ),
        ],
      ),
    );
  }
}

Widget _box(String titre, String texte) {
  return Container(
    width: double.infinity,
    padding: const EdgeInsets.all(14),
    decoration: BoxDecoration(
      color: Palette.bg(0xFFFFEAF2),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          titre,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.bold,
            color: Palette.fg(0xFFD81B60),
          ),
        ),
        const SizedBox(height: 5),
        Text(
          texte,
          style: TextStyle(
            fontSize: 11,
            height: 1.4,
            color: Palette.fg(0xFF665B62),
          ),
        ),
      ],
    ),
  );
}

class Changement {
  final IconData icon;
  final String texte;

  const Changement(this.icon, this.texte);
}

const changements = [
  Changement(Icons.pregnant_woman, 'Votre ventre est plus visible.'),
  Changement(Icons.favorite_border, 'Vos seins peuvent être plus sensibles.'),
  Changement(
    Icons.accessibility_new,
    'Des crampes dans les jambes peuvent survenir.',
  ),
  Changement(Icons.mood, 'Des variations d’humeur sont possibles.'),
  Changement(Icons.bedtime, 'Vous pouvez ressentir plus de fatigue.'),
];

/// Anneau de progression : trimestre, semaine et part de la grossesse faite.
class _Progression extends StatelessWidget {
  const _Progression({required this.pregnancy});

  final PregnancyModel pregnancy;

  @override
  Widget build(BuildContext context) {
    final progress = pregnancyProgress(pregnancy);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Palette.surface,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        children: [
          Text(
            'Votre progression',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: Palette.fg(0xFF55515A),
            ),
          ),

          // TalkBack lit une phrase complète plutôt que « 22 SA + 5 j ».
          Semantics(
            label:
                '${trimestreLabel(pregnancy.trimestre)}, '
                '${pregnancy.semaine} semaines et ${pregnancy.jour} jours, '
                '${(progress * 100).round()} % du parcours',
            excludeSemantics: true,
            child: SizedBox(
              height: 220,
              width: 220,
              child: Stack(
                alignment: Alignment.center,
                children: [
                  PieChart(
                    PieChartData(
                      centerSpaceRadius: 65,
                      sectionsSpace: 0,
                      startDegreeOffset: -90,
                      sections: [
                        PieChartSectionData(
                          value: progress * 100,
                          color: Palette.c(0xFFFF2D6F),
                          radius: 17,
                          title: '',
                        ),
                        PieChartSectionData(
                          value: (1 - progress) * 100,
                          color: Palette.c(0xFFEFE7EB),
                          radius: 17,
                          title: '',
                        ),
                      ],
                    ),
                  ),

                  // Centre de l'anneau (130 px) : le texte rétrécit au lieu
                  // de déborder quand il est agrandi dans les réglages.
                  SizedBox.square(
                    dimension: 120,
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            trimestreLabel(pregnancy.trimestre),
                            style: TextStyle(
                              fontSize: 11,
                              color: Palette.fg(0xFF666670),
                            ),
                          ),
                          Text(
                            '${pregnancy.semaine} SA + ${pregnancy.jour} j',
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.bold,
                            ),
                          ),

                          SizedBox(height: 3),
                          Text(
                            '${(progress * 100).round()} %',
                            style: TextStyle(
                              fontSize: 23,
                              fontWeight: FontWeight.bold,
                              color: Palette.fg(0xFFD81B60),
                            ),
                          ),
                          Text(
                            'de parcours',
                            style: TextStyle(
                              fontSize: 10,
                              color: Palette.fg(0xFF666670),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
