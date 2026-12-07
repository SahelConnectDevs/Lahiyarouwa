import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../../../widgets/listen_button.dart';
import '../../enfant/screens/enfant_detail_page.dart';
import '../../../view/tab_bar_page.dart';
import '../../planning_familial/screens/planning_familial_page.dart';
import '../data/models/notification_model.dart';
import '../providers/notification_provider.dart';
import '../../../core/theme/palette.dart';

/// Centre de notifications : rappels, suivi des alertes, messages de l'équipe.
class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});

  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<NotificationProvider>().sync(),
    );
  }

  Widget? _destination(NotificationModel n) => switch (n.ecran) {
    'enfant' when n.ref != null => EnfantDetailPage(childId: n.ref!),
    'planification' => const PlanningFamilialPage(),
    // Onglet « Conseils » de l'écran Bébé / Maman / Conseils.
    'conseils' => const MatherInfoPage(initialIndex: 2),
    _ => null,
  };

  void _open(NotificationModel n) {
    context.read<NotificationProvider>().markRead(n);
    final destination = _destination(n);
    if (destination != null) {
      Navigator.push(context, MaterialPageRoute(builder: (_) => destination));
    }
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<NotificationProvider>();
    final items = provider.items;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar(
        'Notifications',
        actions: [
          if (provider.nonLues > 0)
            TextButton(
              onPressed: provider.markAllRead,
              child: const Text('Tout lire'),
            ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: provider.sync,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 40),
          children: [
            if (provider.status == LoadStatus.loading && items.isEmpty)
              Padding(
                padding: EdgeInsets.only(top: 80),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (provider.status == LoadStatus.error && items.isEmpty)
              LoadErrorView(
                message: provider.errorMessage,
                onRetry: provider.sync,
              )
            else if (items.isEmpty)
              const EmptyState(
                icon: Icons.notifications_none_rounded,
                title: 'Aucune notification',
                message:
                    'Vos rappels de CPN, de vaccins et de planification '
                    'familiale, et les messages de votre centre, apparaîtront ici.',
              )
            else
              for (final n in items)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: _NotificationTile(
                    notification: n,
                    onTap: () => _open(n),
                  ),
                ),
          ],
        ),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  const _NotificationTile({required this.notification, required this.onTap});

  final NotificationModel notification;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final n = notification;
    final (icon, color) = switch (n.type) {
      'rappel' => (Icons.event_available_rounded, AppColors.primary),
      'alerte' => (Icons.support_agent_rounded, AppColors.success),
      'conseil' => (Icons.lightbulb_rounded, AppColors.warning),
      _ => (Icons.campaign_rounded, Palette.c(0xFF3B82C4)),
    };
    return SurfaceCard(
      onTap: onTap,
      color: n.lu ? Palette.surface : Palette.c(0xFFFFF6F9),
      borderColor: n.lu ? AppColors.border : Palette.c(0xFFF7C9D8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 21),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  n.titre,
                  style: TextStyle(
                    color: AppColors.textDark,
                    fontSize: 13.5,
                    fontWeight: n.lu ? FontWeight.w600 : FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  n.corps,
                  style: TextStyle(
                    color: AppColors.textDark,
                    fontSize: 12.5,
                    height: 1.35,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        _when(n.date),
                        style: TextStyle(
                          color: AppColors.textMuted,
                          fontSize: 11,
                        ),
                      ),
                    ),
                    ListenButton(
                      id: 'notification:${n.id}',
                      text: '${n.titre}. ${n.corps}',
                      langue: 'fr',
                      compact: true,
                    ),
                  ],
                ),
              ],
            ),
          ),
          if (!n.lu)
            Container(
              width: 9,
              height: 9,
              margin: const EdgeInsets.only(top: 4, left: 6),
              decoration: BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
            ),
        ],
      ),
    );
  }

  static String _when(DateTime date) {
    final days = -Dates.daysFromToday(date);
    final time =
        '${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
    if (days == 0) return 'Aujourd’hui à $time';
    if (days == 1) return 'Hier à $time';
    return Dates.long(date);
  }
}

/// Cloche avec le nombre de notifications non lues (en-têtes de l'app).
class NotificationBell extends StatelessWidget {
  const NotificationBell({super.key, this.color});

  /// Couleur de la cloche (par défaut celle du texte, selon le thème).
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final count = context.watch<NotificationProvider>().nonLues;
    return IconButton(
      tooltip: 'Notifications',
      onPressed: () => Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const NotificationsPage()),
      ),
      icon: Badge(
        isLabelVisible: count > 0,
        label: Text(count > 9 ? '9+' : '$count'),
        backgroundColor: AppColors.primary,
        child: Icon(
          Icons.notifications_none_rounded,
          color: color ?? AppColors.textDark,
        ),
      ),
    );
  }
}
