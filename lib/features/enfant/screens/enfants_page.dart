import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../core/utils/load_status.dart';
import '../../../widgets/feature_ui.dart';
import '../data/models/child_model.dart';
import '../providers/enfant_provider.dart';
import 'child_form_page.dart';
import 'enfant_detail_page.dart';

/// « Mes enfants » : liste des enfants suivis, accès à leur carnet de vaccins.
class EnfantsPage extends StatefulWidget {
  const EnfantsPage({super.key});

  @override
  State<EnfantsPage> createState() => _EnfantsPageState();
}

class _EnfantsPageState extends State<EnfantsPage> {
  @override
  void initState() {
    super.initState();
    final provider = context.read<EnfantProvider>();
    if (provider.status != LoadStatus.loaded) {
      WidgetsBinding.instance.addPostFrameCallback((_) => provider.load());
    }
  }

  Future<void> _add() async {
    final child = await Navigator.push<ChildModel>(
      context,
      MaterialPageRoute(builder: (_) => const ChildFormPage()),
    );
    if (child == null || !mounted) return;
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => EnfantDetailPage(childId: child.id)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<EnfantProvider>();
    final children = provider.children;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Mes enfants'),
      floatingActionButton: children.isEmpty
          ? null
          : FloatingActionButton.extended(
              onPressed: _add,
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add_rounded),
              label: const Text('Ajouter'),
            ),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: provider.load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 100),
          children: [
            if (provider.status == LoadStatus.loading && children.isEmpty)
              const Padding(
                padding: EdgeInsets.only(top: 80),
                child: Center(
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (provider.status == LoadStatus.error && children.isEmpty)
              LoadErrorView(
                message: provider.errorMessage,
                onRetry: provider.load,
              )
            else if (children.isEmpty)
              EmptyState(
                icon: Icons.child_care_rounded,
                title: 'Aucun enfant enregistré',
                message:
                    'Ajoutez votre enfant pour suivre son calendrier de '
                    'vaccination et recevoir des rappels.',
                action: SizedBox(
                  width: 220,
                  child: PrimaryButton(
                    label: 'Ajouter un enfant',
                    icon: Icons.add_rounded,
                    onPressed: _add,
                  ),
                ),
              )
            else
              for (final child in children) ...[
                _ChildCard(
                  child: child,
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => EnfantDetailPage(childId: child.id),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
              ],
          ],
        ),
      ),
    );
  }
}

class _ChildCard extends StatelessWidget {
  const _ChildCard({required this.child, required this.onTap});

  final ChildModel child;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isGirl = child.sexe == ChildSex.fille;
    return SurfaceCard(
      onTap: onTap,
      child: Row(
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: isGirl
                ? const Color(0xFFFFE7EF)
                : const Color(0xFFE8F4FF),
            child: Icon(
              Icons.child_care_rounded,
              color: isGirl ? AppColors.primary : const Color(0xFF3B82C4),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  child.prenom,
                  style: const TextStyle(
                    color: AppColors.textDark,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '${child.ageLabel()} · né${isGirl ? 'e' : ''} le '
                  '${Dates.long(child.dateNaissance)}',
                  style: const TextStyle(
                    color: AppColors.textMuted,
                    fontSize: 12,
                  ),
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
}
