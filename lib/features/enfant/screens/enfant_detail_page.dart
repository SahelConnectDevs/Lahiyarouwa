import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../../rappels/providers/rappel_provider.dart';
import '../../vaccination/data/models/vaccine_entry_model.dart';
import '../data/models/child_model.dart';
import '../providers/enfant_provider.dart';
import 'child_form_page.dart';

/// Fiche d'un enfant : son âge et son carnet de vaccination, avec les dates
/// prévues calculées par l'API d'après sa date de naissance.
class EnfantDetailPage extends StatefulWidget {
  const EnfantDetailPage({super.key, required this.childId});

  final String childId;

  @override
  State<EnfantDetailPage> createState() => _EnfantDetailPageState();
}

class _EnfantDetailPageState extends State<EnfantDetailPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final provider = context.read<EnfantProvider>();
      // Ouverte depuis un rappel : la liste des enfants n'est peut-être pas
      // encore chargée.
      if (provider.byId(widget.childId) == null) provider.load();
      provider.loadCalendar(widget.childId);
    });
  }

  Future<void> _edit(ChildModel child) async {
    final provider = context.read<EnfantProvider>();
    final updated = await Navigator.push<ChildModel>(
      context,
      MaterialPageRoute(builder: (_) => ChildFormPage(initial: child)),
    );
    if (updated != null) {
      await provider.loadCalendar(child.id);
      _refreshReminders();
    }
  }

  Future<void> _delete(ChildModel child) async {
    final provider = context.read<EnfantProvider>();
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('Supprimer ${child.prenom} ?'),
        content: const Text(
          'Sa fiche et les vaccins enregistrés seront définitivement '
          'supprimés.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Annuler'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text(
              'Supprimer',
              style: TextStyle(color: AppColors.danger),
            ),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    if (await provider.remove(child.id)) {
      _refreshReminders();
      navigator.pop();
      showFeatureSnack(messenger, '${child.prenom} a été supprimé(e).');
    } else {
      showFeatureSnack(
        messenger,
        provider.errorMessage ?? 'Suppression impossible.',
      );
    }
  }

  Future<void> _recordDose(VaccineEntryModel entry, ChildModel child) async {
    final provider = context.read<EnfantProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final date = await pickPastDate(
      context,
      helpText: 'Date du vaccin : ${entry.nom}',
      initialDate: entry.datePrevue,
      firstDate: child.dateNaissance,
    );
    if (date == null) return;
    final ok = await provider.recordDose(child.id, entry.vaccinId, date);
    if (ok) _refreshReminders();
    showFeatureSnack(
      messenger,
      ok
          ? 'Vaccin enregistré : ${entry.nom}'
          : provider.errorMessage ?? 'Échec de l’enregistrement.',
    );
  }

  Future<void> _cancelDose(VaccineEntryModel entry, ChildModel child) async {
    final provider = context.read<EnfantProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Annuler ce vaccin ?'),
        content: Text('${entry.nom} sera de nouveau marqué comme non reçu.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Non'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Oui, annuler'),
          ),
        ],
      ),
    );
    if (confirmed != true || entry.doseId == null) return;
    final ok = await provider.cancelDose(child.id, entry.doseId!);
    if (ok) _refreshReminders();
    if (!ok) {
      showFeatureSnack(messenger, provider.errorMessage ?? 'Échec.');
    }
  }

  /// Les rappels de l'accueil dépendent des vaccins des enfants.
  void _refreshReminders() => context.read<RappelProvider>().load();

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<EnfantProvider>();
    final child = provider.byId(widget.childId);
    if (child == null) {
      return Scaffold(
        backgroundColor: AppColors.background,
        appBar: featureAppBar('Enfant'),
        body: switch (provider.status) {
          LoadStatus.error => LoadErrorView(
            message: provider.errorMessage,
            onRetry: provider.load,
          ),
          LoadStatus.loaded => const EmptyState(
            icon: Icons.child_care_rounded,
            title: 'Enfant introuvable',
            message: 'Cette fiche a peut-être été supprimée.',
          ),
          _ => const Center(
            child: CircularProgressIndicator(color: AppColors.primary),
          ),
        },
      );
    }
    final calendar = provider.calendarOf(child.id);
    final loading = provider.isCalendarLoading(child.id);
    final done = calendar?.where((e) => e.isDone).length ?? 0;
    final late =
        calendar?.where((e) => e.statut == VaccineStatus.enRetard).length ?? 0;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar(
        child.prenom,
        actions: [
          PopupMenuButton<String>(
            onSelected: (value) =>
                value == 'edit' ? _edit(child) : _delete(child),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'edit', child: Text('Modifier')),
              PopupMenuItem(
                value: 'delete',
                child: Text(
                  'Supprimer',
                  style: TextStyle(color: AppColors.danger),
                ),
              ),
            ],
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: () => provider.loadCalendar(child.id),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 40),
          children: [
            _Header(
              child: child,
              done: done,
              total: calendar?.length,
              late: late,
            ),
            const SectionLabel('Carnet de vaccination'),
            if (calendar == null && loading)
              const Padding(
                padding: EdgeInsets.only(top: 40),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (calendar == null)
              LoadErrorView(
                message: provider.errorMessage,
                onRetry: () => provider.loadCalendar(child.id),
              )
            else if (calendar.isEmpty)
              const EmptyState(
                icon: Icons.vaccines_rounded,
                title: 'Calendrier indisponible',
                message:
                    'Aucun vaccin n’est encore configuré pour les enfants.',
              )
            else
              for (final entry in calendar) ...[
                _VaccineTile(
                  entry: entry,
                  busy: provider.isSaving,
                  onRecord: () => _recordDose(entry, child),
                  onCancel: () => _cancelDose(entry, child),
                ),
                const SizedBox(height: 8),
              ],
          ],
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({
    required this.child,
    required this.done,
    required this.total,
    required this.late,
  });

  final ChildModel child;
  final int done;
  final int? total;
  final int late;

  @override
  Widget build(BuildContext context) {
    final details = [
      'Né${child.sexe == ChildSex.fille ? 'e' : ''} le ${Dates.long(child.dateNaissance)}',
      if (child.poidsNaissanceGrammes != null)
        '${(child.poidsNaissanceGrammes! / 1000).toStringAsFixed(2).replaceAll('.', ',')} kg',
    ].join(' · ');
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
          Row(
            children: [
              const CircleAvatar(
                radius: 26,
                backgroundColor: Colors.white,
                child: Icon(
                  Icons.child_care_rounded,
                  color: AppColors.primary,
                  size: 30,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      child.ageLabel(),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      details,
                      style: const TextStyle(color: Colors.white, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (total != null && total! > 0) ...[
            const SizedBox(height: 16),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: done / total!,
                minHeight: 8,
                backgroundColor: Colors.white.withValues(alpha: 0.3),
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '$done vaccin${done > 1 ? 's' : ''} reçu${done > 1 ? 's' : ''} sur $total'
              '${late > 0 ? ' · $late en retard' : ''}',
              style: const TextStyle(
                color: Colors.white,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _VaccineTile extends StatelessWidget {
  const _VaccineTile({
    required this.entry,
    required this.busy,
    required this.onRecord,
    required this.onCancel,
  });

  final VaccineEntryModel entry;
  final bool busy;
  final VoidCallback onRecord;
  final VoidCallback onCancel;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (entry.statut) {
      VaccineStatus.fait => ('Reçu', AppColors.success),
      VaccineStatus.enRetard => ('En retard', AppColors.danger),
      VaccineStatus.aVenir => ('À venir', AppColors.warning),
    };
    final when = entry.isDone && entry.recueLe != null
        ? 'Reçu le ${Dates.long(entry.recueLe!)}'
        : entry.datePrevue != null
        ? 'Prévu le ${Dates.long(entry.datePrevue!)}'
        : entry.moment;

    return SurfaceCard(
      borderColor: entry.statut == VaccineStatus.enRetard
          ? AppColors.danger.withValues(alpha: 0.35)
          : AppColors.border,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  [entry.nom, ?entry.dose].join(' · '),
                  style: const TextStyle(
                    color: AppColors.textDark,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              StatusPill(label: label, color: color),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${entry.moment} · $when',
            style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
          ),
          if (entry.description != null && entry.description!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              entry.description!,
              style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
            ),
          ],
          const SizedBox(height: 8),
          Align(
            alignment: Alignment.centerRight,
            child: entry.isDone
                ? TextButton(
                    onPressed: busy || entry.doseId == null ? null : onCancel,
                    child: const Text('Annuler'),
                  )
                : TextButton.icon(
                    onPressed: busy ? null : onRecord,
                    icon: const Icon(Icons.check_circle_outline_rounded),
                    label: const Text('Vaccin reçu'),
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.primary,
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
