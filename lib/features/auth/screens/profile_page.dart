import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../widgets/error_banner_widget.dart';
import '../../../widgets/feature_ui.dart';
import '../providers/auth_provider.dart';
import 'change_password_page.dart';
import 'privacy_page.dart';

/// « Mes informations » : nom, e-mail, date de naissance ; le téléphone sert
/// d'identifiant et ne se modifie pas ici.
class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _email;
  DateTime? _birthDate;
  bool _birthDateCleared = false;

  @override
  void initState() {
    super.initState();
    final auth = context.read<AuthProvider>();
    final user = auth.currentUser;
    _name = TextEditingController(text: user?.name);
    _email = TextEditingController(text: user?.email);
    _birthDate = user?.birthDate;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      auth.clearError();
      auth.loadAgent();
    });
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final date = await pickPastDate(
      context,
      helpText: 'Date de naissance',
      initialDate: _birthDate ?? DateTime(now.year - 25),
      firstDate: DateTime(now.year - 70),
    );
    if (date != null) {
      setState(() {
        _birthDate = date;
        _birthDateCleared = false;
      });
    }
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final auth = context.read<AuthProvider>();
    final messenger = ScaffoldMessenger.of(context);
    final user = auth.currentUser;
    final email = _email.text.trim();
    final ok = await auth.updateProfile(
      name: _name.text.trim() != user?.name ? _name.text.trim() : null,
      email: email.isNotEmpty && email != user?.email ? email : null,
      clearEmail: email.isEmpty && user?.email != null,
      birthDate: _birthDate != user?.birthDate ? _birthDate : null,
      clearBirthDate: _birthDateCleared,
    );
    if (ok) showFeatureSnack(messenger, 'Informations enregistrées.');
  }

  InputDecoration _decoration(String label, {String? error, String? hint}) =>
      InputDecoration(
        labelText: label,
        hintText: hint,
        errorText: error,
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.border),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final errors = auth.fieldErrors;
    final agent = auth.agent;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar('Mes informations'),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 30),
            children: [
              if (auth.errorMessage != null && errors.isEmpty) ...[
                ErrorBannerWidget(message: auth.errorMessage!),
                const SizedBox(height: 14),
              ],
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                decoration: _decoration('Nom complet', error: errors['name']),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Le nom est requis.'
                    : null,
              ),
              const SizedBox(height: 14),
              InputDecorator(
                decoration: _decoration('Téléphone (identifiant)'),
                child: Text(
                  auth.currentUser?.phone ?? '—',
                  style: const TextStyle(color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                decoration: _decoration(
                  'E-mail (facultatif)',
                  error: errors['email'],
                ),
                validator: (v) {
                  final value = v?.trim() ?? '';
                  if (value.isEmpty) return null;
                  return RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(value)
                      ? null
                      : 'E-mail invalide.';
                },
              ),
              const SizedBox(height: 14),
              InkWell(
                onTap: _pickBirthDate,
                borderRadius: BorderRadius.circular(14),
                child: InputDecorator(
                  decoration: _decoration(
                    'Date de naissance (facultatif)',
                    error: errors['birthDate'],
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          _birthDate == null ? '—' : Dates.long(_birthDate!),
                        ),
                      ),
                      if (_birthDate != null)
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          tooltip: 'Effacer',
                          icon: const Icon(Icons.close_rounded, size: 18),
                          onPressed: () => setState(() {
                            _birthDate = null;
                            _birthDateCleared = true;
                          }),
                        ),
                      const Icon(
                        Icons.calendar_month_rounded,
                        color: AppColors.primary,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 22),
              PrimaryButton(
                label: 'Enregistrer',
                loading: auth.isSaving,
                onPressed: _save,
              ),
              const SectionLabel('Mon agent communautaire'),
              SurfaceCard(
                child: Row(
                  children: [
                    const Icon(
                      Icons.support_agent_rounded,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        agent == null
                            ? 'Aucun agent ne vous suit pour l’instant.'
                            : '${agent.name}${agent.phone != null ? '\n${agent.phone}' : ''}',
                        style: const TextStyle(height: 1.4),
                      ),
                    ),
                  ],
                ),
              ),
              const SectionLabel('Sécurité et confidentialité'),
              SurfaceCard(
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const ChangePasswordPage()),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.lock_outline_rounded, color: AppColors.primary),
                    SizedBox(width: 12),
                    Expanded(child: Text('Changer mon mot de passe')),
                    Icon(Icons.arrow_forward_ios_rounded, size: 14),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              SurfaceCard(
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const PrivacyPage()),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.privacy_tip_outlined, color: AppColors.primary),
                    SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Partage avec mon agent, suppression du compte',
                      ),
                    ),
                    Icon(Icons.arrow_forward_ios_rounded, size: 14),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
