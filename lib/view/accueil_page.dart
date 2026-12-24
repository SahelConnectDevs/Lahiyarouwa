import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/utils/dates.dart';
import '../features/assistant_ia/screens/assistant_page.dart';
import '../features/auth/providers/auth_provider.dart';
import '../features/conseils/providers/conseil_provider.dart';
import '../features/grossesse/data/models/cpn_visit_model.dart';
import '../features/grossesse/data/models/pregnancy_model.dart';
import '../features/grossesse/providers/grossesse_provider.dart';
import '../features/notifications/screens/notifications_page.dart';
import '../features/rappels/providers/rappel_provider.dart';
import '../features/rappels/screens/rappels_page.dart';
import '../features/vaccination/providers/vaccination_provider.dart';
import '../widgets/drawer_widegt.dart';
import '../widgets/fetus_widget.dart';
import '../widgets/info_card_widget.dart';
import '../widgets/menu_card_widget.dart';
import '../widgets/tab_guide_button.dart';
import 'ddr_page.dart';
import 'tab_bar_page.dart';
import '../core/theme/palette.dart';
import '../core/utils/load_status.dart';
import '../widgets/skeleton.dart';

Color get _pink => Palette.c(0xFFD81B60);
Color get _ink => Palette.c(0xFF172033);

/// Marge latérale commune à tous les blocs de l'accueil.
const _gutter = 16.0;

class AccueilPage extends StatefulWidget {
  const AccueilPage({super.key, this.onOpenTab});

  /// Ouvre un onglet de la barre du bas (1 = CPN, 2 = Vaccin).
  final ValueChanged<int>? onOpenTab;

  @override
  State<AccueilPage> createState() => _AccueilPageState();
}

class _AccueilPageState extends State<AccueilPage> {
  static const _defaultConseil =
      'Prenez quelques minutes pour vous reposer et vous détendre.';

  Future<void> _refresh() async {
    final grossesse = context.read<GrossesseProvider>();
    final conseils = context.read<ConseilProvider>();
    final vaccination = context.read<VaccinationProvider>();
    final rappels = context.read<RappelProvider>();
    await Future.wait([grossesse.load(), vaccination.load(), rappels.load()]);
    await conseils.load(semaine: grossesse.pregnancy?.semaine);
  }

  /// « Dans 8 jours », « En cours », « En retard »… pour la prochaine CPN.
  String _cpnWhen(CpnVisitModel? visit) {
    if (visit == null) return 'Toutes effectuées';
    final debut = visit.fenetreDebut;
    switch (visit.statut) {
      case CpnStatus.enRetard:
        return 'En retard';
      case CpnStatus.enCours:
        return 'À faire maintenant';
      default:
        if (debut == null) return 'Après l’accouchement';
        final days = Dates.daysFromToday(debut);
        return days <= 0 ? 'À faire maintenant' : 'Dans $days jours';
    }
  }

  void _push(Widget page) =>
      Navigator.push(context, MaterialPageRoute<void>(builder: (_) => page));

  @override
  Widget build(BuildContext context) {
    final nom = context.watch<AuthProvider>().firstName;
    final grossesse = context.watch<GrossesseProvider>();
    final vaccination = context.watch<VaccinationProvider>();
    final conseil =
        context.watch<ConseilProvider>().conseilDuJour()?.contenu ??
        _defaultConseil;
    final pregnancy = grossesse.pregnancy;
    final nextCpn = grossesse.nextCpn;
    final nextVaccin = vaccination.next;
    final reminders = context.watch<RappelProvider>().reminders;
    final now = DateTime.now();

    final today = [
      (
        Icons.water_drop_rounded,
        Colors.blue,
        'Pensez à boire régulièrement de l’eau tout au long de la journée.',
      ),
      (
        Icons.favorite_rounded,
        _pink,
        'Avez-vous bien dormi cette nuit ? Reposez-vous dès que possible.',
      ),
      (
        Icons.restaurant_rounded,
        Palette.c(0xFF66A84F),
        'Privilégiez les fruits, légumes et aliments riches en fer.',
      ),
      (Icons.self_improvement_rounded, Palette.c(0xFF9C6ADE), conseil),
    ];

    return Scaffold(
      backgroundColor: Palette.bg(0xFFFFFBFC),
      appBar: AppBar(
        backgroundColor: Palette.surface,
        surfaceTintColor: Palette.surface,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Bonjour, $nom',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: _ink,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              Dates.long(now),
              style: TextStyle(fontSize: 12, color: Palette.fg(0xFF7A8190)),
            ),
          ],
        ),
        actions: [
          TabGuideButton(onglet: 'accueil'),
          NotificationBell(color: _pink),
        ],
      ),
      drawer: DrawerWidget(onOpenSettings: () => widget.onOpenTab?.call(4)),
      body: RefreshIndicator(
        color: _pink,
        onRefresh: _refresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(_gutter, 12, _gutter, 110),
          children: [
            if (pregnancy == null && grossesse.status == LoadStatus.loading)
              // Grossesse en cours de chargement : forme de la carte.
              const Skeleton(child: SkeletonBox(height: 190, radius: 24))
            else if (pregnancy == null)
              const _NoPregnancyCard()
            else
              _PregnancyCard(
                pregnancy: pregnancy,
                echelle: grossesse.fetalSize?.echelle ?? 1,
                taille: grossesse.fetalSize?.tailleLabel,
                poids: grossesse.fetalSize?.poidsLabel,
              ),
            const SizedBox(height: 16),
            _AssistantCard(onTap: () => _push(const AssistantPage())),
            const _Section('Suivi de grossesse'),
            Row(
              children: [
                Expanded(
                  child: MenuCardWidget(
                    icon: Icons.child_care_rounded,
                    title: 'Bébé',
                    subtitle: 'Sa croissance',
                    onTap: () => _push(const MatherInfoPage(initialIndex: 0)),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: MenuCardWidget(
                    icon: Icons.pregnant_woman_rounded,
                    title: 'Maman',
                    subtitle: 'Votre santé',
                    onTap: () => _push(const MatherInfoPage(initialIndex: 1)),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: MenuCardWidget(
                    icon: Icons.lightbulb_rounded,
                    title: 'Conseils',
                    subtitle: 'Pour vous',
                    onTap: () => _push(const MatherInfoPage(initialIndex: 2)),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: InfoCardWidget(
                      title: 'Prochaine CPN',
                      icon: Icons.calendar_month_rounded,
                      iconColor: _pink,
                      info1: nextCpn != null ? 'CPN ${nextCpn.numero}' : 'CPN',
                      info2: pregnancy == null
                          ? 'DDR à renseigner'
                          : _cpnWhen(nextCpn),
                      info3: nextCpn?.fenetreDebut != null
                          ? Dates.long(nextCpn!.fenetreDebut!)
                          : nextCpn?.periode ?? '—',
                      onTap: () => widget.onOpenTab?.call(1),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: InfoCardWidget(
                      title: 'Prochain vaccin',
                      icon: Icons.vaccines_rounded,
                      iconColor: _pink,
                      info1: nextVaccin?.nom ?? 'À jour',
                      info2: nextVaccin == null
                          ? 'Aucun en attente'
                          : nextVaccin.dose ?? 'À faire',
                      info3: nextVaccin?.moment ?? '—',
                      onTap: () => widget.onOpenTab?.call(2),
                    ),
                  ),
                ],
              ),
            ),
            if (reminders.isNotEmpty) ...[
              _Section(
                'Mes rappels',
                action: TextButton(
                  onPressed: () => _push(const RappelsPage()),
                  style: TextButton.styleFrom(
                    foregroundColor: _pink,
                    visualDensity: VisualDensity.compact,
                  ),
                  child: Text('Tout voir (${reminders.length})'),
                ),
              ),
              for (final reminder in reminders.take(3))
                ReminderTile(reminder: reminder, compact: true),
            ],
            const _Section('Aujourd’hui'),
            for (final (index, (icon, color, text)) in today.indexed) ...[
              if (index > 0) const SizedBox(height: 10),
              _TodayTile(icon: icon, color: color, text: text),
            ],
          ],
        ),
      ),
    );
  }
}

/// Titre de section de l'accueil, avec une action facultative à droite.
class _Section extends StatelessWidget {
  const _Section(this.title, {this.action});

  final String title;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(top: 24, bottom: action == null ? 12 : 4),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: _ink,
            ),
          ),
        ),
        ?action,
      ],
    ),
  );
}

/// Carte rose : semaine de grossesse, progression, terme et taille du bébé.
class _PregnancyCard extends StatelessWidget {
  const _PregnancyCard({
    required this.pregnancy,
    required this.echelle,
    this.taille,
    this.poids,
  });

  final PregnancyModel pregnancy;
  final double echelle;
  final String? taille;
  final String? poids;

  @override
  Widget build(BuildContext context) {
    final semaine = pregnancy.semaine;
    final progress = (semaine / 40).clamp(0.0, 1.0);
    final dpa = pregnancy.termePrevu;
    const white = Colors.white;
    final soft = Colors.white.withValues(alpha: 0.85);

    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [Palette.bg(0xFFE91663), Palette.bg(0xFFFF7189)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: _pink.withValues(alpha: 0.18),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned(right: -30, top: -40, child: _Bubble(size: 120)),
          Positioned(right: 40, bottom: -60, child: _Bubble(size: 130)),
          Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                Expanded(
                  flex: 6,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Vous êtes à',
                        style: TextStyle(color: white, fontSize: 13),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          Text(
                            '$semaine',
                            style: const TextStyle(
                              color: white,
                              fontSize: 40,
                              fontWeight: FontWeight.bold,
                              height: 1,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              'SA + ${pregnancy.jour} j',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: white,
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        pregnancy.trimestre == 1
                            ? '1er trimestre'
                            : '${pregnancy.trimestre}e trimestre',
                        style: TextStyle(color: soft, fontSize: 12),
                      ),
                      const SizedBox(height: 12),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: LinearProgressIndicator(
                          value: progress,
                          minHeight: 6,
                          backgroundColor: Colors.white.withValues(alpha: 0.25),
                          valueColor: const AlwaysStoppedAnimation(white),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${(progress * 100).round()} % du parcours',
                        style: TextStyle(color: soft, fontSize: 11),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          const Icon(
                            Icons.event_rounded,
                            color: white,
                            size: 16,
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              'Terme : ${Dates.short(dpa)}',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: white,
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Encore ${pregnancy.semainesRestantes} semaines',
                        style: TextStyle(color: soft, fontSize: 11),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  flex: 4,
                  child: Column(
                    children: [
                      FetusWidget(echelle: echelle, size: 110),
                      if (taille != null || poids != null) ...[
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.9),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            [taille, poids].whereType<String>().join(' · '),
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: Palette.fg(0xFF555555),
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: Colors.white.withValues(alpha: 0.08),
      shape: BoxShape.circle,
    ),
  );
}

/// Mise en avant de l'assistant santé, juste sous la carte de grossesse.
class _AssistantCard extends StatelessWidget {
  const _AssistantCard({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: Palette.surface,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: BorderSide(color: Palette.bg(0xFFF7D3E0), width: 1.5),
    ),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [Palette.bg(0xFF8E5BE8), _pink],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.support_agent_rounded,
                color: Colors.white,
                size: 28,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Une question sur votre santé ?',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: _ink,
                    ),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'L’assistant répond avec des conseils validés, '
                    'et peut vous les lire à voix haute.',
                    style: TextStyle(
                      fontSize: 12,
                      height: 1.35,
                      color: Palette.fg(0xFF5F6675),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(color: _pink, shape: BoxShape.circle),
              child: const Icon(
                Icons.arrow_forward_rounded,
                color: Colors.white,
                size: 20,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _TodayTile extends StatelessWidget {
  const _TodayTile({
    required this.icon,
    required this.color,
    required this.text,
  });

  final IconData icon;
  final Color color;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
    decoration: BoxDecoration(
      color: Palette.surface,
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: Palette.bg(0xFFEFE8EB)),
    ),
    child: Row(
      children: [
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: color, size: 20),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(
            text,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 13, height: 1.35),
          ),
        ),
      ],
    ),
  );
}

/// Carte affichée à la place du compteur de semaines tant qu'aucune
/// grossesse n'est déclarée (DDR « Plus tard » ou grossesse terminée).
class _NoPregnancyCard extends StatelessWidget {
  const _NoPregnancyCard();

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(18),
    decoration: BoxDecoration(
      gradient: LinearGradient(
        colors: [Palette.bg(0xFFE91663), Palette.bg(0xFFFF7189)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Suivi de grossesse',
          style: TextStyle(
            color: Colors.white,
            fontSize: 16,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 6),
        const Text(
          'Indiquez la date de vos dernières règles pour suivre l’évolution '
          'de votre grossesse et recevoir votre calendrier de CPN.',
          style: TextStyle(color: Colors.white, fontSize: 13, height: 1.4),
        ),
        const SizedBox(height: 12),
        ElevatedButton(
          onPressed: () => Navigator.push(
            context,
            MaterialPageRoute<void>(builder: (_) => const DdrPage()),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: Palette.surface,
            foregroundColor: Palette.fg(0xFFAD1457), // 4,5:1 sur blanc
          ),
          child: const Text('Renseigner la date'),
        ),
      ],
    ),
  );
}
