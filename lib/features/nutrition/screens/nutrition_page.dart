import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../../../widgets/language_menu_button.dart';
import '../../../widgets/listen_button.dart';
import '../data/models/nutrition_models.dart';
import '../providers/nutrition_provider.dart';

/// « Nutrition » : d'abord ce qui concerne l'utilisatrice aujourd'hui
/// (grossesse, allaitement, âge de chaque enfant), puis toutes les fiches.
class NutritionPage extends StatefulWidget {
  const NutritionPage({super.key});

  @override
  State<NutritionPage> createState() => _NutritionPageState();
}

class _NutritionPageState extends State<NutritionPage> {
  static const _periods = [
    ('grossesse', 'Grossesse'),
    ('allaitement', 'Allaitement'),
    ('enfant', 'Enfant'),
  ];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<NutritionProvider>().load(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 2,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          backgroundColor: Colors.white,
          surfaceTintColor: Colors.white,
          centerTitle: true,
          foregroundColor: AppColors.textDark,
          actions: const [LanguageMenuButton()],
          title: const Text(
            'Nutrition',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          bottom: const TabBar(
            labelColor: AppColors.primary,
            indicatorColor: AppColors.primary,
            unselectedLabelColor: AppColors.textMuted,
            tabs: [
              Tab(text: 'Pour moi'),
              Tab(text: 'Toutes les fiches'),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            const _ForMeTab(),
            _CatalogTab(periods: _periods),
          ],
        ),
      ),
    );
  }
}

class _ForMeTab extends StatelessWidget {
  const _ForMeTab();

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<NutritionProvider>();
    final forMe = provider.forMe;

    return RefreshIndicator(
      color: AppColors.primary,
      onRefresh: provider.load,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(18, 8, 18, 40),
        children: [
          if (provider.status == LoadStatus.loading && forMe.isEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 80),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              ),
            )
          else if (provider.status == LoadStatus.error && forMe.isEmpty)
            LoadErrorView(
              message: provider.errorMessage,
              onRetry: provider.load,
            )
          else if (forMe.isEmpty)
            const EmptyState(
              icon: Icons.restaurant_rounded,
              title: 'Rien de personnalisé pour l’instant',
              message:
                  'Indiquez votre grossesse ou ajoutez vos enfants pour voir '
                  'les conseils adaptés. Les autres fiches sont dans '
                  '« Toutes les fiches ».',
            )
          else ...[
            if (forMe.grossesse.isNotEmpty) ...[
              SectionLabel(
                'Grossesse · ${forMe.semaineGrossesse ?? '?'} semaines',
              ),
              for (final f in forMe.grossesse) FicheCard(fiche: f),
            ],
            if (forMe.allaitement.isNotEmpty) ...[
              const SectionLabel('Allaitement'),
              for (final f in forMe.allaitement) FicheCard(fiche: f),
            ],
            for (final child in forMe.enfants) ...[
              SectionLabel('${child.prenom} · ${_age(child.ageMois)}'),
              for (final f in child.fiches) FicheCard(fiche: f),
            ],
          ],
          const SizedBox(height: 10),
          const Text(
            'Conseils généraux : en cas de doute, de perte de poids ou de '
            'refus de manger, consultez le centre de santé.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.textMuted, fontSize: 11.5),
          ),
        ],
      ),
    );
  }

  static String _age(int months) {
    if (months < 24) return '$months mois';
    return '${months ~/ 12} ans';
  }
}

class _CatalogTab extends StatefulWidget {
  const _CatalogTab({required this.periods});

  final List<(String, String)> periods;

  @override
  State<_CatalogTab> createState() => _CatalogTabState();
}

class _CatalogTabState extends State<_CatalogTab> {
  late String _period = widget.periods.first.$1;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<NutritionProvider>().loadPeriod(_period),
    );
  }

  void _select(String period) {
    setState(() => _period = period);
    context.read<NutritionProvider>().loadPeriod(period);
  }

  @override
  Widget build(BuildContext context) {
    final fiches = context.watch<NutritionProvider>().byPeriod(_period);
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 14, 18, 40),
      children: [
        Wrap(
          spacing: 8,
          children: [
            for (final (value, label) in widget.periods)
              ChoiceChip(
                label: Text(label),
                selected: _period == value,
                selectedColor: const Color(0xFFFFE7EF),
                onSelected: (_) => _select(value),
              ),
          ],
        ),
        const SizedBox(height: 12),
        if (fiches == null)
          const Padding(
            padding: EdgeInsets.only(top: 60),
            child: Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            ),
          )
        else if (fiches.isEmpty)
          const EmptyState(
            icon: Icons.restaurant_rounded,
            title: 'Aucune fiche',
            message: 'Aucune fiche publiée pour cette période.',
          )
        else
          for (final f in fiches) FicheCard(fiche: f),
      ],
    );
  }
}

/// Une fiche : titre, texte, aliments conseillés et à éviter (repliable).
class FicheCard extends StatelessWidget {
  const FicheCard({super.key, required this.fiche});

  final NutritionFicheModel fiche;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Material(
      color: Colors.white,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: AppColors.border),
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
          childrenPadding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          leading: const CircleAvatar(
            radius: 18,
            backgroundColor: Color(0xFFEAF6EC),
            child: Icon(
              Icons.restaurant_rounded,
              color: AppColors.success,
              size: 19,
            ),
          ),
          title: Text(
            fiche.titre,
            style: const TextStyle(
              color: AppColors.textDark,
              fontSize: 14,
              fontWeight: FontWeight.w800,
            ),
          ),
          children: [
            Text(
              fiche.contenu,
              style: const TextStyle(
                color: AppColors.textDark,
                fontSize: 13,
                height: 1.45,
              ),
            ),
            if (fiche.aliments.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'À privilégier',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: AppColors.success,
                ),
              ),
              const SizedBox(height: 6),
              _Chips(items: fiche.aliments, color: AppColors.success),
            ],
            if (fiche.aEviter.isNotEmpty) ...[
              const SizedBox(height: 12),
              const Text(
                'À éviter',
                style: TextStyle(
                  fontWeight: FontWeight.w700,
                  color: AppColors.danger,
                ),
              ),
              const SizedBox(height: 6),
              _Chips(items: fiche.aEviter, color: AppColors.danger),
            ],
            Align(
              alignment: Alignment.centerLeft,
              child: ListenButton(
                id: 'nutrition:${fiche.code}',
                text: fiche.spokenText,
                langue: fiche.langue,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _Chips extends StatelessWidget {
  const _Chips({required this.items, required this.color});

  final List<String> items;
  final Color color;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: 6,
    runSpacing: 6,
    children: [
      for (final item in items)
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.08),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            item,
            style: const TextStyle(color: AppColors.textDark, fontSize: 12),
          ),
        ),
    ],
  );
}
