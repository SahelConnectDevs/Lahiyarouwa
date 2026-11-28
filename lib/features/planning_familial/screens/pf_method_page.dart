import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../widgets/feature_ui.dart';
import '../../rappels/providers/rappel_provider.dart';
import '../data/models/pf_method_model.dart';
import '../providers/planning_familial_provider.dart';
import 'planning_familial_page.dart' show formatTime;

/// Fiche d'une méthode : à quoi s'attendre, puis « J'utilise cette méthode »
/// pour la suivre et recevoir ses rappels.
class PfMethodPage extends StatelessWidget {
  const PfMethodPage({super.key, required this.method});

  final PfMethodModel method;

  Future<void> _start(BuildContext context) async {
    final provider = context.read<PlanningFamilialProvider>();
    final rappels = context.read<RappelProvider>();
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final result = await showModalBottomSheet<(DateTime, String?)>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _StartSheet(method: method),
    );
    if (result == null) return;
    final ok = await provider.start(method, result.$1, heure: result.$2);
    if (ok) {
      rappels.load();
      navigator.pop();
    }
    showFeatureSnack(
      messenger,
      ok
          ? '${method.nom} enregistrée comme votre méthode.'
          : provider.errorMessage ?? 'Échec de l’enregistrement.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<PlanningFamilialProvider>();
    final isCurrent = provider.current?.methode.code == method.code;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar(method.nom),
      bottomNavigationBar: !method.canBeFollowed || isCurrent
          ? null
          : SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 8, 18, 12),
                child: PrimaryButton(
                  label: provider.current == null
                      ? 'J’utilise cette méthode'
                      : 'Passer à cette méthode',
                  icon: Icons.favorite_rounded,
                  loading: provider.isSaving,
                  onPressed: () => _start(context),
                ),
              ),
            ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 30),
        children: [
          SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (method.resume != null)
                  Text(
                    method.resume!,
                    style: const TextStyle(
                      color: AppColors.textDark,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      height: 1.35,
                    ),
                  ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    StatusPill(
                      label: method.efficaciteLabel,
                      color: method.efficacite == 'tres_efficace'
                          ? AppColors.success
                          : AppColors.warning,
                    ),
                    StatusPill(
                      label: method.categorieLabel,
                      color: AppColors.primary,
                    ),
                    StatusPill(
                      label: method.hormonale ? 'Hormonale' : 'Sans hormones',
                      color: const Color(0xFF7357C8),
                    ),
                  ],
                ),
                if (method.dureeProtection != null) ...[
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      const Icon(
                        Icons.shield_outlined,
                        size: 18,
                        color: AppColors.textMuted,
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          'Protection : ${method.dureeProtection}',
                          style: const TextStyle(
                            color: AppColors.textMuted,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          if (isCurrent)
            const Padding(
              padding: EdgeInsets.only(top: 10),
              child: StatusPill(
                label: 'C’est votre méthode actuelle',
                color: AppColors.primary,
              ),
            ),
          _BulletSection(
            title: 'Avantages',
            icon: Icons.thumb_up_alt_outlined,
            color: AppColors.success,
            items: method.avantages,
          ),
          _BulletSection(
            title: 'Effets possibles',
            icon: Icons.info_outline_rounded,
            color: AppColors.warning,
            items: method.effetsSecondaires,
          ),
          _BulletSection(
            title: 'À savoir',
            icon: Icons.checklist_rounded,
            color: AppColors.primary,
            items: method.conditions,
          ),
          const SizedBox(height: 18),
          const Text(
            'Demandez conseil à un agent de santé avant de commencer ou '
            'd’arrêter une méthode.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.textMuted, fontSize: 11.5),
          ),
        ],
      ),
    );
  }
}

class _BulletSection extends StatelessWidget {
  const _BulletSection({
    required this.title,
    required this.icon,
    required this.color,
    required this.items,
  });

  final String title;
  final IconData icon;
  final Color color;
  final List<String> items;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SectionLabel(title),
        SurfaceCard(
          child: Column(
            children: [
              for (final item in items)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(icon, size: 17, color: color),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          item,
                          style: const TextStyle(
                            color: AppColors.textDark,
                            fontSize: 13,
                            height: 1.35,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Feuille « J'utilise cette méthode » : date de début et, pour la pilule,
/// l'heure du rappel quotidien.
class _StartSheet extends StatefulWidget {
  const _StartSheet({required this.method});

  final PfMethodModel method;

  @override
  State<_StartSheet> createState() => _StartSheetState();
}

class _StartSheetState extends State<_StartSheet> {
  DateTime _date = DateTime.now();
  TimeOfDay _time = const TimeOfDay(hour: 20, minute: 0);

  String get _dateLabel => switch (widget.method.rappelMode) {
    RappelMode.quotidien => 'Début de la plaquette en cours',
    RappelMode.intervalle => 'Date de la dernière injection',
    RappelMode.echeance => 'Date de la pose',
    RappelMode.aucun => 'Date de début',
  };

  @override
  Widget build(BuildContext context) {
    final daily = widget.method.rappelMode == RappelMode.quotidien;
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            widget.method.nom,
            style: const TextStyle(
              color: AppColors.textDark,
              fontSize: 17,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 4),
          const Text(
            'Ces dates servent à calculer vos rappels.',
            style: TextStyle(color: AppColors.textMuted, fontSize: 12.5),
          ),
          const SizedBox(height: 10),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(
              Icons.calendar_month_rounded,
              color: AppColors.primary,
            ),
            title: Text(_dateLabel),
            subtitle: Text(Dates.long(_date)),
            trailing: const Icon(Icons.edit_outlined, size: 18),
            onTap: () async {
              final date = await pickPastDate(
                context,
                helpText: _dateLabel,
                initialDate: _date,
                firstDate: DateTime(DateTime.now().year - 10),
              );
              if (date != null) setState(() => _date = date);
            },
          ),
          if (daily)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(
                Icons.schedule_rounded,
                color: AppColors.primary,
              ),
              title: const Text('Heure de la pilule'),
              subtitle: Text(formatTime(_time)),
              trailing: const Icon(Icons.edit_outlined, size: 18),
              onTap: () async {
                final time = await showTimePicker(
                  context: context,
                  initialTime: _time,
                  helpText: 'Heure de la pilule',
                );
                if (time != null) setState(() => _time = time);
              },
            ),
          const SizedBox(height: 16),
          PrimaryButton(
            label: 'Enregistrer',
            onPressed: () => Navigator.pop(context, (
              _date,
              daily ? formatTime(_time) : null,
            )),
          ),
        ],
      ),
    );
  }
}
