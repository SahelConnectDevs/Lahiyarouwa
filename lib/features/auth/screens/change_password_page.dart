import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../widgets/error_banner_widget.dart';
import '../../../widgets/feature_ui.dart';
import '../providers/auth_provider.dart';
import '../../../core/theme/palette.dart';

const _minLength = 6;

/// Changement de mot de passe. En mode [forced] (mot de passe provisoire
/// remis par un agent ou un admin), c'est l'écran racine : pas de retour
/// possible, seulement « Se déconnecter ».
class ChangePasswordPage extends StatefulWidget {
  const ChangePasswordPage({super.key, this.forced = false});

  final bool forced;

  @override
  State<ChangePasswordPage> createState() => _ChangePasswordPageState();
}

class _ChangePasswordPageState extends State<ChangePasswordPage> {
  final _formKey = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _new = TextEditingController();
  final _confirm = TextEditingController();
  bool _obscure = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => context.read<AuthProvider>().clearError(),
    );
  }

  @override
  void dispose() {
    _current.dispose();
    _new.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final auth = context.read<AuthProvider>();
    final navigator = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final ok = await auth.changePassword(
      currentPassword: _current.text,
      newPassword: _new.text,
    );
    if (!ok) return;
    showFeatureSnack(messenger, 'Mot de passe changé.');
    // En mode forcé, main.dart affiche l'app dès que mustChangePassword passe à false.
    if (!widget.forced) navigator.pop();
  }

  InputDecoration _decoration(String label, {String? error, String? hint}) =>
      InputDecoration(
        labelText: label,
        helperText: hint,
        errorText: error,
        filled: true,
        fillColor: Palette.surface,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide(color: AppColors.border),
        ),
        suffixIcon: IconButton(
          tooltip: _obscure
              ? 'Afficher le mot de passe'
              : 'Masquer le mot de passe',
          icon: Icon(_obscure ? Icons.visibility : Icons.visibility_off),
          onPressed: () => setState(() => _obscure = !_obscure),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final errors = auth.fieldErrors;

    return PopScope(
      canPop: !widget.forced,
      child: Scaffold(
        backgroundColor: AppColors.background,
        appBar: AppBar(
          backgroundColor: Palette.surface,
          surfaceTintColor: Palette.surface,
          centerTitle: true,
          automaticallyImplyLeading: !widget.forced,
          foregroundColor: AppColors.textDark,
          title: Text(
            widget.forced ? 'Choisissez votre mot de passe' : 'Mot de passe',
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
          ),
        ),
        body: SafeArea(
          child: Form(
            key: _formKey,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(18, 18, 18, 30),
              children: [
                if (widget.forced) ...[
                  SurfaceCard(
                    color: Palette.bg(0xFFFFF4F7),
                    borderColor: Palette.bg(0xFFF7DCE4),
                    child: Text(
                      'Votre compte a été créé avec un mot de passe provisoire. '
                      'Choisissez maintenant le vôtre : vous seule le '
                      'connaîtrez.',
                      style: TextStyle(height: 1.4),
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                if (auth.errorMessage != null && errors.isEmpty) ...[
                  ErrorBannerWidget(message: auth.errorMessage!),
                  const SizedBox(height: 14),
                ],
                TextFormField(
                  controller: _current,
                  obscureText: _obscure,
                  decoration: _decoration(
                    widget.forced
                        ? 'Mot de passe provisoire'
                        : 'Mot de passe actuel',
                    error: errors['currentPassword'],
                  ),
                  validator: (v) => (v == null || v.isEmpty) ? 'Requis.' : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _new,
                  obscureText: _obscure,
                  decoration: _decoration(
                    'Nouveau mot de passe',
                    error: errors['newPassword'],
                    hint: 'Au moins $_minLength caractères.',
                  ),
                  validator: (v) => (v == null || v.length < _minLength)
                      ? 'Au moins $_minLength caractères.'
                      : null,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _confirm,
                  obscureText: _obscure,
                  decoration: _decoration('Confirmer le nouveau mot de passe'),
                  validator: (v) => v != _new.text
                      ? 'Les deux mots de passe ne correspondent pas.'
                      : null,
                ),
                const SizedBox(height: 22),
                PrimaryButton(
                  label: 'Changer le mot de passe',
                  loading: auth.isSaving,
                  onPressed: _submit,
                ),
                if (widget.forced) ...[
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: auth.logout,
                    child: const Text('Se déconnecter'),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
