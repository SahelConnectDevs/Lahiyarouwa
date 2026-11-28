import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../../core/utils/dates.dart';
import '../../../widgets/error_banner_widget.dart';
import '../../../widgets/feature_ui.dart';
import '../data/models/child_model.dart';
import '../providers/enfant_provider.dart';

/// Ajout (sans [initial]) ou modification d'un enfant. Renvoie l'enfant
/// enregistré par `Navigator.pop`.
class ChildFormPage extends StatefulWidget {
  const ChildFormPage({super.key, this.initial});

  final ChildModel? initial;

  @override
  State<ChildFormPage> createState() => _ChildFormPageState();
}

class _ChildFormPageState extends State<ChildFormPage> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _prenom;
  late final TextEditingController _poids;
  DateTime? _dateNaissance;
  ChildSex? _sexe;
  bool _dateMissing = false;

  @override
  void initState() {
    super.initState();
    final initial = widget.initial;
    _prenom = TextEditingController(text: initial?.prenom);
    _poids = TextEditingController(
      text: initial?.poidsNaissanceGrammes?.toString(),
    );
    _dateNaissance = initial?.dateNaissance;
    _sexe = initial?.sexe;
  }

  @override
  void dispose() {
    _prenom.dispose();
    _poids.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final date = await pickPastDate(
      context,
      helpText: 'Date de naissance',
      initialDate: _dateNaissance,
      firstDate: DateTime(DateTime.now().year - 18),
    );
    if (date != null) {
      setState(() {
        _dateNaissance = date;
        _dateMissing = false;
      });
    }
  }

  Future<void> _submit() async {
    final valid = _formKey.currentState!.validate();
    setState(() => _dateMissing = _dateNaissance == null);
    if (!valid || _dateNaissance == null) return;

    final provider = context.read<EnfantProvider>();
    final navigator = Navigator.of(context);
    final child = await provider.save(
      id: widget.initial?.id,
      prenom: _prenom.text.trim(),
      dateNaissance: _dateNaissance!,
      sexe: _sexe,
      poidsNaissanceGrammes: int.tryParse(_poids.text.trim()),
    );
    if (child != null) navigator.pop(child);
  }

  InputDecoration _decoration(String label, {String? hint, String? error}) =>
      InputDecoration(
        labelText: label,
        hintText: hint,
        errorText: error,
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final provider = context.watch<EnfantProvider>();
    final errors = provider.fieldErrors;
    final editing = widget.initial != null;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: featureAppBar(editing ? 'Modifier' : 'Ajouter un enfant'),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 30),
            children: [
              if (provider.errorMessage != null && errors.isEmpty) ...[
                ErrorBannerWidget(message: provider.errorMessage!),
                const SizedBox(height: 14),
              ],
              TextFormField(
                controller: _prenom,
                textCapitalization: TextCapitalization.words,
                maxLength: 100,
                decoration: _decoration('Prénom', error: errors['prenom']),
                validator: (v) => (v == null || v.trim().isEmpty)
                    ? 'Le prénom est requis.'
                    : null,
              ),
              const SizedBox(height: 8),
              InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: _pickDate,
                child: InputDecorator(
                  decoration: _decoration(
                    'Date de naissance',
                    error: _dateMissing
                        ? 'La date de naissance est requise.'
                        : errors['dateNaissance'],
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          _dateNaissance == null
                              ? 'Choisir une date'
                              : Dates.long(_dateNaissance!),
                          style: TextStyle(
                            color: _dateNaissance == null
                                ? AppColors.textMuted
                                : AppColors.textDark,
                            fontSize: 15,
                          ),
                        ),
                      ),
                      const Icon(
                        Icons.calendar_month_rounded,
                        color: AppColors.primary,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'Sexe (facultatif)',
                style: TextStyle(
                  color: AppColors.textDark,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 10,
                children: [
                  for (final sexe in ChildSex.values)
                    ChoiceChip(
                      label: Text(sexe.label),
                      selected: _sexe == sexe,
                      selectedColor: const Color(0xFFFFE7EF),
                      labelStyle: TextStyle(
                        color: _sexe == sexe
                            ? AppColors.primary
                            : AppColors.textDark,
                        fontWeight: FontWeight.w600,
                      ),
                      onSelected: (selected) =>
                          setState(() => _sexe = selected ? sexe : null),
                    ),
                ],
              ),
              if (errors['sexe'] != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(
                    errors['sexe']!,
                    style: const TextStyle(
                      color: AppColors.danger,
                      fontSize: 12,
                    ),
                  ),
                ),
              const SizedBox(height: 18),
              TextFormField(
                controller: _poids,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: _decoration(
                  'Poids de naissance en grammes (facultatif)',
                  hint: 'ex : 3200',
                  error: errors['poidsNaissanceGrammes'],
                ),
                validator: (v) {
                  if (v == null || v.trim().isEmpty) return null;
                  final n = int.tryParse(v.trim());
                  if (n == null || n < 300 || n > 7000) {
                    return 'Entre 300 et 7000 grammes.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 26),
              PrimaryButton(
                label: editing ? 'Enregistrer' : 'Ajouter',
                loading: provider.isSaving,
                onPressed: _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
