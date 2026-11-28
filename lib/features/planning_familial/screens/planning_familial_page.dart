import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../../rappels/providers/rappel_provider.dart';
import '../data/models/pf_method_model.dart';
import '../data/models/pf_record_model.dart';
import '../providers/planning_familial_provider.dart';
import 'pf_method_page.dart';

/// « Planification familiale » : la méthode suivie et son prochain rappel,
/// puis le catalogue des méthodes pour s'informer ou en commencer une.
class PlanningFamilialPage extends StatefulWidget {
  const PlanningFamilialPage({super.key});

  @override
  State<PlanningFamilialPage> createState() => _PlanningFamilialPageState();
}

class _PlanningFamilialPageState extends State<PlanningFamilialPage> {
  @override
  void initState() {
    super.initState();
    final provider = context.read<PlanningFamilialProvider>();
    if (provider.status != LoadStatus.loaded) {
      WidgetsBinding.instance.addPostFrameCallback((_) => provider.load());
    }
  }

  Future<void> _renew(PfRecordModel current) async {
    final provider = context.read<PlanningFamilialProvider>();
    final rappels = context.read<RappelProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final label = current.methode.rappelMode.renewLabel ?? 'Renouvellement';
    final date = await pickPastDate(
      context,
      helpText: label,
      firstDate: current.dateDebut,
    );
    if (date == null) return;
    final ok = await provider.renew(date);
    if (ok) rappels.load();
    showFeatureSnack(
      messenger,
      ok ? 'C’est noté : $label.' : provider.errorMessage ?? 'Échec.',
    );
  }

  Future<void> _changeTime(PfRecordModel current) async {
    final provider = context.read<PlanningFamilialProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final parts = (current.prochainRappel?.heure ?? '20:00').split(':');
    final time = await showTimePicker(
      context: context,
      helpText: 'Heure de la pilule',
      initialTime: TimeOfDay(
        hour: int.tryParse(parts.first) ?? 20,
        minute: int.tryParse(parts.last) ?? 0,
      ),
    );
    if (time == null) return;
    final ok = await provider.updateReminderTime(formatTime(time));
    if (!ok) showFeatureSnack(messenger, provider.errorMessage ?? 'Échec.');
  }

  Future<void> _stop(PfRecordModel current) async {
    final provider = context.read<PlanningFamilialProvider>();
    final rappels = context.read<RappelProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final result = await showModalBottomSheet<(DateTime, String?)>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => _StopSheet(since: current.dateDebut),
    );
    if (result == null) return;
    final ok = await provider.stop(result.$1, raison: result.$2);
    if (ok) rappels.load();
    showFeatureSnack(
      messenger,
      ok
          ? 'Arrêt de ${current.methode.nom} enregistré.'
          : provider.errorMessage ?? 'Échec.',
    );
  }

  void _openMethod(PfMethodModel method) => Navigator.push(
    context,
    MaterialPageRoute(builder: (_) => PfMethodPage(method: method)),
  );

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<PlanningFamilialProvider>();
    final current = provider.current;
    final byCategory = <String, List<PfMethodModel>>{};
    for (final method in provider.methods) {
      byCategory.putIfAbsent(method.categorieLabel, () => []).add(method);
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Planification familiale'),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: provider.load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 40),
          children: [
            if (provider.status == LoadStatus.loading &&
                provider.methods.isEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 80),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (provider.status == LoadStatus.error &&
                provider.methods.isEmpty)
              LoadErrorView(
                message: provider.errorMessage,
                onRetry: provider.load,
              )
            else ...[
              if (current != null)
                _CurrentMethodCard(
                  current: current,
                  busy: provider.isSaving,
                  onRenew: () => _renew(current),
                  onChangeTime: () => _changeTime(current),
                  onStop: () => _stop(current),
                  onDetails: () => _openMethod(current.methode),
                )
              else
                const _IntroCard(),
              for (final entry in byCategory.entries) ...[
                SectionLabel(entry.key),
                for (final method in entry.value) ...[
                  _MethodTile(
                    method: method,
                    isCurrent: current?.methode.code == method.code,
                    onTap: () => _openMethod(method),
                  ),
                  const SizedBox(height: 8),
                ],
              ],
              if (provider.pastMethods.isNotEmpty) ...[
                const SectionLabel('Méthodes précédentes'),
                for (final record in provider.pastMethods)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: _HistoryTile(record: record),
                  ),
              ],
              const SizedBox(height: 14),
              const Text(
                'Ces informations ne remplacent pas une consultation. Parlez '
                'de la méthode qui vous convient avec un agent de santé ou '
                'votre centre de santé.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textMuted, fontSize: 11.5),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// `HH:MM`, format attendu par l'API.
String formatTime(TimeOfDay time) =>
    '${time.hour.toString().padLeft(2, '0')}:'
    '${time.minute.toString().padLeft(2, '0')}';

class _IntroCard extends StatelessWidget {
  const _IntroCard();

  @override
  Widget build(BuildContext context) => SurfaceCard(
    color: const Color(0xFFFFF4F7),
    borderColor: const Color(0xFFF7DCE4),
    child: const Row(
      children: [
        Icon(Icons.favorite_rounded, color: AppColors.primary, size: 30),
        SizedBox(width: 12),
        Expanded(
          child: Text(
            'Découvrez les méthodes ci-dessous. Si vous en utilisez déjà '
            'une, ouvrez-la et touchez « J’utilise cette méthode » pour '
            'recevoir vos rappels.',
            style: TextStyle(
              color: AppColors.textDark,
              fontSize: 12.5,
              height: 1.4,
            ),
          ),
        ),
      ],
    ),
  );
}

class _CurrentMethodCard extends StatelessWidget {
  const _CurrentMethodCard({
    required this.current,
    required this.busy,
    required this.onRenew,
    required this.onChangeTime,
    required this.onStop,
    required this.onDetails,
  });

  final PfRecordModel current;
  final bool busy;
  final VoidCallback onRenew;
  final VoidCallback onChangeTime;
  final VoidCallback onStop;
  final VoidCallback onDetails;

  @override
  Widget build(BuildContext context) {
    final rappel = current.prochainRappel;
    final mode = current.methode.rappelMode;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFFF6B8A), AppColors.primary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Ma méthode',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
          const SizedBox(height: 4),
          InkWell(
            onTap: onDetails,
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    current.methode.nom,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                const Icon(
                  Icons.info_outline_rounded,
                  color: Colors.white,
                  size: 20,
                ),
              ],
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Depuis le ${Dates.long(current.dateDebut)}',
            style: const TextStyle(color: Colors.white, fontSize: 12),
          ),
          if (rappel != null) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Row(
                children: [
                  Icon(
                    rappel.enRetard
                        ? Icons.warning_amber_rounded
                        : Icons.notifications_active_outlined,
                    color: rappel.enRetard
                        ? AppColors.danger
                        : AppColors.primary,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${rappel.title} : ${rappel.whenLabel}',
                          style: TextStyle(
                            color: rappel.enRetard
                                ? AppColors.danger
                                : AppColors.textDark,
                            fontWeight: FontWeight.w800,
                            fontSize: 13,
                          ),
                        ),
                        Text(
                          Dates.long(rappel.echeance),
                          style: const TextStyle(
                            color: AppColors.textMuted,
                            fontSize: 12,
                          ),
                        ),
                        if (rappel.heure != null)
                          Text(
                            'Pilule chaque jour à ${rappel.heure}',
                            style: const TextStyle(
                              color: AppColors.textMuted,
                              fontSize: 12,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (mode.renewLabel != null)
                _CardAction(
                  label: mode.renewLabel!,
                  icon: Icons.check_rounded,
                  filled: true,
                  onTap: busy ? null : onRenew,
                ),
              if (mode == RappelMode.quotidien)
                _CardAction(
                  label: 'Changer l’heure',
                  icon: Icons.schedule_rounded,
                  onTap: busy ? null : onChangeTime,
                ),
              _CardAction(
                label: 'J’arrête',
                icon: Icons.stop_circle_outlined,
                onTap: busy ? null : onStop,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CardAction extends StatelessWidget {
  const _CardAction({
    required this.label,
    required this.icon,
    required this.onTap,
    this.filled = false,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onTap;
  final bool filled;

  @override
  Widget build(BuildContext context) => Material(
    color: filled ? Colors.white : Colors.white.withValues(alpha: 0.18),
    borderRadius: BorderRadius.circular(12),
    child: InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 16,
              color: filled ? AppColors.primary : Colors.white,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: filled ? AppColors.primary : Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _MethodTile extends StatelessWidget {
  const _MethodTile({
    required this.method,
    required this.isCurrent,
    required this.onTap,
  });

  final PfMethodModel method;
  final bool isCurrent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    onTap: onTap,
    borderColor: isCurrent ? AppColors.primary : AppColors.border,
    child: Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                method.nom,
                style: const TextStyle(
                  color: AppColors.textDark,
                  fontSize: 14,
                  fontWeight: FontWeight.w800,
                ),
              ),
              if (method.resume != null) ...[
                const SizedBox(height: 3),
                Text(
                  method.resume!,
                  style: const TextStyle(
                    color: AppColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
              const SizedBox(height: 6),
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: [
                  StatusPill(
                    label: method.efficaciteLabel,
                    color: method.efficacite == 'tres_efficace'
                        ? AppColors.success
                        : AppColors.warning,
                  ),
                  if (isCurrent)
                    const StatusPill(
                      label: 'Ma méthode',
                      color: AppColors.primary,
                    ),
                ],
              ),
            ],
          ),
        ),
        const Icon(
          Icons.arrow_forward_ios_rounded,
          size: 14,
          color: Color(0xFFB5AFB3),
        ),
      ],
    ),
  );
}

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.record});

  final PfRecordModel record;

  @override
  Widget build(BuildContext context) => SurfaceCard(
    child: Row(
      children: [
        const Icon(Icons.history_rounded, color: AppColors.textMuted),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                record.methode.nom,
                style: const TextStyle(
                  color: AppColors.textDark,
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                '${Dates.short(record.dateDebut)} → '
                '${record.dateFin != null ? Dates.short(record.dateFin!) : '—'}'
                '${record.raisonArret != null ? ' · ${record.raisonArret}' : ''}',
                style: const TextStyle(
                  color: AppColors.textMuted,
                  fontSize: 12,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

/// Feuille « J'arrête » : date d'arrêt et raison facultative.
class _StopSheet extends StatefulWidget {
  const _StopSheet({required this.since});

  final DateTime since;

  @override
  State<_StopSheet> createState() => _StopSheetState();
}

class _StopSheetState extends State<_StopSheet> {
  static const _reasons = [
    'Désir de grossesse',
    'Effets secondaires',
    'Changement de méthode',
    'Autre',
  ];

  DateTime _date = DateTime.now();
  String? _reason;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      20,
      20,
      20,
      20 + MediaQuery.of(context).viewInsets.bottom,
    ),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Arrêter la méthode',
          style: TextStyle(
            color: AppColors.textDark,
            fontSize: 17,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 14),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: const Icon(
            Icons.calendar_month_rounded,
            color: AppColors.primary,
          ),
          title: const Text('Date d’arrêt'),
          subtitle: Text(Dates.long(_date)),
          onTap: () async {
            final date = await pickPastDate(
              context,
              helpText: 'Date d’arrêt',
              initialDate: _date,
              firstDate: widget.since,
            );
            if (date != null) setState(() => _date = date);
          },
        ),
        const SizedBox(height: 6),
        const Text(
          'Raison (facultatif)',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            for (final reason in _reasons)
              ChoiceChip(
                label: Text(reason),
                selected: _reason == reason,
                selectedColor: const Color(0xFFFFE7EF),
                onSelected: (selected) =>
                    setState(() => _reason = selected ? reason : null),
              ),
          ],
        ),
        const SizedBox(height: 20),
        PrimaryButton(
          label: 'Confirmer l’arrêt',
          onPressed: () => Navigator.pop(context, (_date, _reason)),
        ),
      ],
    ),
  );
}
