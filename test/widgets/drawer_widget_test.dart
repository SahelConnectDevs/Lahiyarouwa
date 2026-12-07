import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/theme/palette.dart';
import 'package:lahiyarouwa/features/apparence/data/theme_repository.dart';
import 'package:lahiyarouwa/features/apparence/providers/theme_provider.dart';
import 'package:lahiyarouwa/features/auth/data/auth_repository.dart';
import 'package:lahiyarouwa/features/auth/data/models/user_model.dart';
import 'package:lahiyarouwa/features/auth/providers/auth_provider.dart';
import 'package:lahiyarouwa/widgets/drawer_widegt.dart';

import '../support/app_services.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

class _MemoryThemeStore implements ThemeStore {
  String? value;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String choice) async => value = choice;
}

void main() {
  late AuthProvider auth;
  late ThemeProvider themes;
  late _MemoryThemeStore themeStore;
  var settingsOpened = 0;

  setUp(() async {
    final repository = MockAuthRepository();
    when(
      () => repository.fetchCurrentUser(),
    ).thenAnswer((_) async => const UserModel(id: 'u1', name: 'Awa'));
    when(() => repository.fetchAgent()).thenAnswer(
      (_) async => const AgentContact(name: 'Moussa', phone: '+22790000002'),
    );
    auth = AuthProvider(repository);
    await auth.restoreSession();
    themeStore = _MemoryThemeStore();
    themes = ThemeProvider(
      ThemeRepository(store: themeStore),
      initial: ThemeMode.light,
      platformBrightness: () => Brightness.light,
    );
    settingsOpened = 0;
  });
  tearDown(() => Palette.dark = false);

  Future<void> openDrawer(WidgetTester tester) async {
    final key = GlobalKey<ScaffoldState>();
    await tester.pumpWidget(
      withAppServices(
        MaterialApp(
          home: Scaffold(
            key: key,
            drawer: DrawerWidget(onOpenSettings: () => settingsOpened++),
            body: const SizedBox(),
          ),
        ),
        providers: [
          ChangeNotifierProvider<AuthProvider>.value(value: auth),
          ChangeNotifierProvider<ThemeProvider>.value(value: themes),
        ],
      ),
    );
    key.currentState!.openDrawer();
    await tester.pumpAndSettle();
  }

  testWidgets('Signes de danger ouvre la page des signes de danger', (
    tester,
  ) async {
    await openDrawer(tester);
    await tester.tap(find.text('Signes de danger'));
    await tester.pumpAndSettle();
    expect(find.byType(DrawerWidget), findsNothing);
    expect(find.text('Saignement par le vagin'), findsOneWidget);
  });

  testWidgets('Urgence affiche les consignes et le numéro de l’agent', (
    tester,
  ) async {
    await openDrawer(tester);
    await tester.tap(find.text('Urgence / Besoin d’aide'));
    await tester.pumpAndSettle();
    expect(
      find.textContaining('centre de santé le plus proche'),
      findsOneWidget,
    );
    expect(find.text('Mon agent : Moussa'), findsOneWidget);
    expect(find.text('+22790000002'), findsOneWidget);
  });

  testWidgets('Paramètres ouvre l’onglet Plus', (tester) async {
    await openDrawer(tester);
    await tester.tap(find.text('Paramètres'));
    await tester.pumpAndSettle();
    expect(settingsOpened, 1);
  });

  testWidgets('Apparence change vraiment le thème', (tester) async {
    await openDrawer(tester);
    await tester.tap(find.text('Apparence'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sombre'));
    await tester.pumpAndSettle();
    expect(themes.mode, ThemeMode.dark);
    expect(themeStore.value, 'sombre');
  });

  testWidgets('Langue propose les langues activées', (tester) async {
    await openDrawer(tester);
    await tester.tap(find.text('Langue'));
    await tester.pumpAndSettle();
    expect(find.text('Langue des contenus et de la lecture'), findsOneWidget);
    await tester.tap(find.text('Hausa'));
    await tester.pumpAndSettle();
    expect(find.text('Langue des contenus et de la lecture'), findsNothing);
  });
}
