import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../../enfant/screens/enfant_detail_page.dart';
import '../../planning_familial/screens/planning_familial_page.dart';
import '../data/models/reminder_model.dart';
import '../providers/rappel_provider.dart';

/// « Mes rappels » : CPN, vaccins des enfants et planification familiale,
/// du plus urgent au moins urgent.
class RappelsPage extends StatefulWidget {
  const RappelsPage({super.key});

  @override
  State<RappelsPage> createState() => _RappelsPageState();
}

class _RappelsPageState extends State<RappelsPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<RappelProvider>().load(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<RappelProvider>();
    final reminders = provider.reminders;
    final late = reminders.where((r) => r.enRetard).toList();
    final upcoming = reminders.where((r) => !r.enRetard).toList();

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Mes rappels'),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: provider.load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 40),
          children: [
            if (provider.status == LoadStatus.loading && reminders.isEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 80),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (provider.status == LoadStatus.error && reminders.isEmpty)
              LoadErrorView(
                message: provider.errorMessage,
                onRetry: provider.load,
              )
            else if (reminders.isEmpty)
              const EmptyState(
                icon: Icons.notifications_none_rounded,
                title: 'Rien à prévoir',
                message:
                    'Aucun rendez-vous dans les ${RappelProvider.horizonJours} '
                    'prochains jours. Vos CPN, les vaccins de vos enfants et '
                    'votre méthode de planification familiale apparaîtront ici.',
              )
            else ...[
              if (late.isNotEmpty) ...[
                const SectionLabel('En retard'),
                for (final r in late) ReminderTile(reminder: r),
              ],
              if (upcoming.isNotEmpty) ...[
                const SectionLabel('À venir'),
                for (final r in upcoming) ReminderTile(reminder: r),
              ],
            ],
          ],
        ),
      ),
    );
  }
}

/// Une ligne de rappel ; ouvre l'écran concerné (enfant, méthode PF).
class ReminderTile extends StatelessWidget {
  const ReminderTile({super.key, required this.reminder, this.compact = false});

  final ReminderModel reminder;
  final bool compact;

  static IconData iconOf(ReminderType type) => switch (type) {
    ReminderType.pf => Icons.favorite_rounded,
    ReminderType.cpn => Icons.pregnant_woman_rounded,
    ReminderType.vaccin => Icons.vaccines_rounded,
  };

  Widget? _destination() => switch (reminder.type) {
    ReminderType.pf => const PlanningFamilialPage(),
    ReminderType.vaccin => EnfantDetailPage(childId: reminder.ref),
    // Les CPN se gèrent dans l'onglet « Cpn ».
    ReminderType.cpn => null,
  };

  @override
  Widget build(BuildContext context) {
    final destination = _destination();
    final color = reminder.enRetard ? AppColors.danger : AppColors.primary;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: SurfaceCard(
        padding: EdgeInsets.all(compact ? 11 : 14),
        borderColor: reminder.enRetard
            ? AppColors.danger.withValues(alpha: 0.35)
            : AppColors.border,
        onTap: destination == null
            ? null
            : () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => destination),
              ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(iconOf(reminder.type), color: color, size: 21),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    reminder.titre,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppColors.textDark,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    compact
                        ? Dates.long(reminder.date)
                        : '${reminder.type.label} · ${Dates.long(reminder.date)}',
                    style: const TextStyle(
                      color: AppColors.textMuted,
                      fontSize: 11.5,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            StatusPill(label: reminder.whenLabel(), color: color),
          ],
        ),
      ),
    );
  }
}
