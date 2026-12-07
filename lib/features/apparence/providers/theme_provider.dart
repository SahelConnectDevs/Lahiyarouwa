import 'package:flutter/material.dart';

import '../../../core/theme/palette.dart';
import '../data/theme_repository.dart';

/// Thème de l'app : clair, sombre ou celui du téléphone (« Système »).
///
/// Tient [Palette.dark] à jour : au choix de l'utilisatrice, et quand le
/// téléphone passe lui-même en sombre / clair si elle a choisi « Système ».
class ThemeProvider extends ChangeNotifier with WidgetsBindingObserver {
  ThemeProvider(
    this._repository, {
    ThemeMode initial = ThemeMode.system,
    Brightness Function()? platformBrightness,
  }) : _mode = initial,
       _platformBrightness =
           platformBrightness ??
           (() =>
               WidgetsBinding.instance.platformDispatcher.platformBrightness) {
    _sync();
    WidgetsBinding.instance.addObserver(this);
  }

  final ThemeRepository _repository;
  final Brightness Function() _platformBrightness;
  ThemeMode _mode;

  ThemeMode get mode => _mode;

  /// Le thème affiché est sombre (choix « Sombre », ou « Système » sur un
  /// téléphone en mode sombre).
  bool get isDark => switch (_mode) {
    ThemeMode.dark => true,
    ThemeMode.light => false,
    ThemeMode.system => _platformBrightness() == Brightness.dark,
  };

  /// Libellé affiché dans les paramètres.
  String get label => labelOf(_mode);

  static String labelOf(ThemeMode mode) => switch (mode) {
    ThemeMode.light => 'Clair',
    ThemeMode.dark => 'Sombre',
    ThemeMode.system => 'Système',
  };

  /// Thème enregistré sur le téléphone (à lire avant le premier écran).
  static Future<ThemeMode> readSaved(ThemeRepository repository) async =>
      _fromKey(await repository.readChoice());

  Future<void> setMode(ThemeMode mode) async {
    if (mode == _mode) return;
    _mode = mode;
    _sync();
    notifyListeners();
    await _repository.saveChoice(_toKey(mode));
  }

  @override
  void didChangePlatformBrightness() {
    if (_mode != ThemeMode.system) return;
    _sync();
    notifyListeners();
  }

  void _sync() => Palette.dark = isDark;

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  static ThemeMode _fromKey(String? key) => switch (key) {
    'clair' => ThemeMode.light,
    'sombre' => ThemeMode.dark,
    _ => ThemeMode.system,
  };

  static String _toKey(ThemeMode mode) => switch (mode) {
    ThemeMode.light => 'clair',
    ThemeMode.dark => 'sombre',
    ThemeMode.system => 'systeme',
  };
}
