import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lahiyarouwa/core/theme/palette.dart';
import 'package:lahiyarouwa/features/apparence/data/theme_repository.dart';
import 'package:lahiyarouwa/features/apparence/providers/theme_provider.dart';

class _MemoryStore implements ThemeStore {
  String? value;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String choice) async => value = choice;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late _MemoryStore store;
  late ThemeRepository repository;
  var platform = Brightness.light;

  setUp(() {
    store = _MemoryStore();
    repository = ThemeRepository(store: store);
    platform = Brightness.light;
  });
  tearDown(() => Palette.dark = false);

  ThemeProvider build([ThemeMode initial = ThemeMode.system]) => ThemeProvider(
    repository,
    initial: initial,
    platformBrightness: () => platform,
  );

  test('« Système » suit le téléphone', () {
    platform = Brightness.dark;
    final provider = build();
    expect(provider.isDark, isTrue);
    expect(Palette.dark, isTrue);
    expect(provider.label, 'Système');

    platform = Brightness.light;
    var notified = false;
    provider.addListener(() => notified = true);
    provider.didChangePlatformBrightness();
    expect(notified, isTrue);
    expect(Palette.dark, isFalse);
  });

  test('un choix explicite ignore le téléphone et est enregistré', () async {
    final provider = build();
    await provider.setMode(ThemeMode.dark);
    expect(provider.isDark, isTrue);
    expect(Palette.dark, isTrue);
    expect(store.value, 'sombre');

    platform = Brightness.dark;
    await provider.setMode(ThemeMode.light);
    expect(provider.isDark, isFalse);
    expect(store.value, 'clair');
  });

  test('readSaved relit le choix enregistré (Système par défaut)', () async {
    expect(await ThemeProvider.readSaved(repository), ThemeMode.system);
    store.value = 'sombre';
    expect(await ThemeProvider.readSaved(repository), ThemeMode.dark);
    store.value = 'clair';
    expect(await ThemeProvider.readSaved(repository), ThemeMode.light);
  });
}
