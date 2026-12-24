import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../widgets/error_banner_widget.dart';
import '../../../widgets/feature_ui.dart';
import '../../../widgets/listen_button.dart';
import '../providers/auth_provider.dart';

/// Texte de l'accord au traitement des données de santé, partagé par la case
/// à cocher de l'inscription et [ConsentPage].
const consentText =
    'J’accepte que mes informations de santé (grossesse, enfants, '
    'planification familiale, signes inquiétants) soient enregistrées pour '
    'mon suivi, comme expliqué dans la politique de confidentialité '
    '(lahiyarouwadayaro.com/confidentialite). Je peux supprimer mon compte '
    'et toutes mes données à tout moment.';

/// Accord au traitement des données de santé, demandé avant tout le reste
/// aux comptes qui n'en ont pas (créés avant que l'app ne le demande, ou par
/// un admin). Écran racine : seulement « J'accepte » ou « Se déconnecter ».
class ConsentPage extends StatelessWidget {
  const ConsentPage({super.key});

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: featureAppBar('Vos données de santé'),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (auth.errorMessage != null) ...[
                ErrorBannerWidget(message: auth.errorMessage!),
                const SizedBox(height: 12),
              ],
              SurfaceCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Avant de continuer, nous avons besoin de votre accord.',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 10),
                    const Text(consentText, style: TextStyle(height: 1.5)),
                    const SizedBox(height: 10),
                    const ListenButton(
                      id: 'consentement',
                      text: consentText,
                      langue: 'fr',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              PrimaryButton(
                key: const Key('consent-accept'),
                label: 'J’accepte',
                loading: auth.isSaving,
                onPressed: auth.giveConsent,
              ),
              const SizedBox(height: 12),
              TextButton(
                onPressed: auth.isSaving ? null : auth.logout,
                child: const Text('Se déconnecter'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
