import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../widgets/error_banner_widget.dart';
import '../../../widgets/feature_ui.dart';
import '../providers/auth_provider.dart';

/// Confidentialité : accord de partage du suivi avec l'agent communautaire
/// (donné ou retiré à tout moment) et suppression définitive du compte.
class PrivacyPage extends StatefulWidget {
  const PrivacyPage({super.key});

  @override
  State<PrivacyPage> createState() => _PrivacyPageState();
}

class _PrivacyPageState extends State<PrivacyPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final auth = context.read<AuthProvider>();
      auth.clearError();
      auth.loadAgent();
    });
  }

  Future<void> _togglePartage(bool value) async {
    final auth = context.read<AuthProvider>();
    final messenger = ScaffoldMessenger.of(context);
    if (!value) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('Retirer le partage ?'),
          content: const Text(
            'Votre agent ne verra plus votre grossesse, votre méthode de '
            'planification ni vos rendez-vous. Il pourra moins bien vous '
            'aider à ne pas les manquer. Il verra toujours les alertes que '
            'vous lui envoyez.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('Annuler'),
            ),
            TextButton(
              onPressed: () => Navigator.pop(context, true),
              child: const Text('Retirer'),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
    }
    final ok = await auth.setPartageRelais(value);
    if (ok) {
      showFeatureSnack(
        messenger,
        value ? 'Partage activé.' : 'Partage retiré.',
      );
    }
  }

  Future<void> _delete() async {
    final auth = context.read<AuthProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final password = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (_) => const _DeleteSheet(),
    );
    if (password == null) return;
    // En cas de succès, main.dart revient à l'écran d'accueil.
    final ok = await auth.deleteAccount(password);
    if (!ok) {
      showFeatureSnack(
        messenger,
        auth.fieldErrors['password'] ??
            auth.errorMessage ??
            'Suppression impossible.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final partage = auth.currentUser?.partageRelais ?? false;
    final agent = auth.agent;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Confidentialité'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 40),
        children: [
          if (auth.errorMessage != null && auth.fieldErrors.isEmpty) ...[
            ErrorBannerWidget(message: auth.errorMessage!),
            const SizedBox(height: 14),
          ],
          const SectionLabel('Partage avec mon agent communautaire'),
          SurfaceCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        agent == null
                            ? 'Partager mon suivi avec mon agent'
                            : 'Partager mon suivi avec ${agent.name}',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                    Switch(
                      value: partage,
                      activeThumbColor: AppColors.primary,
                      onChanged: auth.isSaving ? null : _togglePartage,
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                const Text(
                  'Avec votre accord, votre agent voit votre semaine de '
                  'grossesse, votre méthode de planification familiale et vos '
                  'rendez-vous (CPN, vaccins), pour vous rappeler de ne pas '
                  'les manquer. Il ne voit jamais vos notes ni vos '
                  'contractions. Vous pouvez changer d’avis à tout moment.',
                  style: TextStyle(
                    color: AppColors.textMuted,
                    fontSize: 12.5,
                    height: 1.4,
                  ),
                ),
                if (agent == null) ...[
                  const SizedBox(height: 8),
                  const Text(
                    'Aucun agent ne vous suit pour l’instant : votre choix '
                    's’appliquera quand un agent vous sera attribué.',
                    style: TextStyle(color: AppColors.textMuted, fontSize: 12),
                  ),
                ],
              ],
            ),
          ),
          const SectionLabel('Mes données'),
          const SurfaceCard(
            child: Text(
              'Politique de confidentialité :\nlahiyarouwadayaro.com/confidentialite',
              style: TextStyle(height: 1.5),
            ),
          ),
          const SizedBox(height: 8),
          SurfaceCard(
            onTap: auth.isSaving ? null : _delete,
            borderColor: AppColors.danger.withValues(alpha: 0.35),
            child: const Row(
              children: [
                Icon(Icons.delete_forever_rounded, color: AppColors.danger),
                SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Supprimer mon compte et mes données',
                    style: TextStyle(
                      color: AppColors.danger,
                      fontWeight: FontWeight.w700,
                    ),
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

/// Confirmation de suppression : case à cocher + mot de passe.
class _DeleteSheet extends StatefulWidget {
  const _DeleteSheet();

  @override
  State<_DeleteSheet> createState() => _DeleteSheetState();
}

class _DeleteSheetState extends State<_DeleteSheet> {
  final _password = TextEditingController();
  bool _understood = false;

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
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
            'Supprimer mon compte',
            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          const Text(
            'Votre compte, votre grossesse, vos enfants, vos vaccins, vos '
            'alertes et tout votre suivi seront effacés définitivement. '
            'Cette action est irréversible.',
            style: TextStyle(height: 1.4),
          ),
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            value: _understood,
            activeColor: AppColors.danger,
            controlAffinity: ListTileControlAffinity.leading,
            title: const Text('J’ai compris, je veux tout supprimer'),
            onChanged: (v) => setState(() => _understood = v ?? false),
          ),
          TextField(
            controller: _password,
            obscureText: true,
            decoration: InputDecoration(
              labelText: 'Mon mot de passe',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 50,
            child: ElevatedButton(
              onPressed: _understood && _password.text.isNotEmpty
                  ? () => Navigator.pop(context, _password.text)
                  : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.danger,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: const Text('Supprimer définitivement'),
            ),
          ),
        ],
      ),
    );
  }
}
