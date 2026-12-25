import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'core/network/api_client.dart';
import 'core/services/voice_recorder.dart';
import 'core/theme/palette.dart';
import 'core/utils/load_status.dart';
import 'features/alertes/data/alerte_repository.dart';
import 'features/alertes/providers/alerte_provider.dart';
import 'features/apparence/data/theme_repository.dart';
import 'features/apparence/providers/theme_provider.dart';
import 'features/assistant_ia/data/assistant_repository.dart';
import 'features/assistant_ia/providers/assistant_provider.dart';
import 'features/auth/data/auth_repository.dart';
import 'features/auth/providers/auth_provider.dart';
import 'features/auth/screens/change_password_page.dart';
import 'features/auth/screens/consent_page.dart';
import 'features/conseils/data/conseil_repository.dart';
import 'features/conseils/providers/conseil_provider.dart';
import 'features/contractions/data/contraction_repository.dart';
import 'features/contractions/providers/contraction_provider.dart';
import 'features/enfant/data/enfant_repository.dart';
import 'features/enfant/providers/enfant_provider.dart';
import 'features/grossesse/data/grossesse_repository.dart';
import 'features/grossesse/providers/grossesse_provider.dart';
import 'features/langues/data/langue_repository.dart';
import 'features/langues/providers/language_provider.dart';
import 'features/lecture/data/tab_guide_repository.dart';
import 'features/lecture/providers/read_aloud_provider.dart';
import 'features/lecture/providers/tab_guide_provider.dart';
import 'features/notifications/data/notification_repository.dart';
import 'features/notifications/data/notification_sync.dart';
import 'features/notifications/providers/notification_provider.dart';
import 'features/notifications/screens/notifications_page.dart';
import 'features/notifications/services/background_sync.dart';
import 'features/notifications/services/phone_notifier.dart';
import 'features/nutrition/data/nutrition_repository.dart';
import 'features/nutrition/providers/nutrition_provider.dart';
import 'features/planning_familial/data/planning_familial_repository.dart';
import 'features/planning_familial/providers/planning_familial_provider.dart';
import 'features/rappels/data/rappel_repository.dart';
import 'features/rappels/providers/rappel_provider.dart';
import 'features/vaccination/data/vaccination_repository.dart';
import 'features/vaccination/providers/vaccination_provider.dart';
import 'onboarding/welcome_page.dart';
import 'view/ddr_page.dart';
import 'view/home_page.dart';
import 'widgets/app_loader.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Notifications sur le téléphone (sans Firebase) : affichage local et
  // synchronisation de fond Android. Une panne ici ne doit pas bloquer l'app.
  try {
    await PhoneNotifier.instance.init(onTap: _openNotifications);
    await BackgroundSync.initialize();
  } catch (_) {}
  // Thème lu avant le premier écran, pour ne pas afficher un éclair blanc.
  final themes = ThemeRepository();
  final theme = await ThemeProvider.readSaved(themes);
  runApp(LahiyarouwaApp(themeRepository: themes, initialTheme: theme));
}

/// Toucher une notification du téléphone ouvre le centre de notifications.
void _openNotifications() => _navigatorKey.currentState?.push(
  MaterialPageRoute(builder: (_) => const NotificationsPage()),
);

/// Navigator racine : vidé à chaque connexion/déconnexion pour que les
/// écrans empilés (connexion, inscription, paramètres...) ne restent pas
/// au-dessus de l'écran racine.
final _navigatorKey = GlobalKey<NavigatorState>();

class LahiyarouwaApp extends StatelessWidget {
  const LahiyarouwaApp({
    super.key,
    this.themeRepository,
    this.initialTheme = ThemeMode.system,
  });

  /// Stockage du thème choisi (par défaut sur le téléphone).
  final ThemeRepository? themeRepository;
  final ThemeMode initialTheme;

  static Color get _seed => Palette.c(0xFFD81B60);

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        // Thème clair / sombre / système, réglé dans « Plus › Apparence ».
        ChangeNotifierProvider<ThemeProvider>(
          create: (_) => ThemeProvider(
            themeRepository ?? ThemeRepository(),
            initial: initialTheme,
          ),
        ),
        // ApiClient : instance unique, injectée dans chaque repository.
        Provider<ApiClient>(create: (_) => ApiClient()),
        // Micro et réécoute des messages vocaux (remplacés dans les tests).
        Provider<VoiceRecorder>(create: (_) => DeviceVoiceRecorder()),
        Provider<VoicePlayer>(create: (_) => DeviceVoicePlayer()),
        // Lecture à haute voix, partagée par tous les écrans.
        ChangeNotifierProvider<ReadAloudProvider>(
          create: (_) => ReadAloudProvider(),
        ),
        ProxyProvider<ApiClient, LangueRepository>(
          update: (_, api, _) => LangueRepository(api),
        ),
        ChangeNotifierProxyProvider<LangueRepository, LanguageProvider>(
          create: (context) =>
              LanguageProvider(context.read<LangueRepository>()),
          update: (_, repository, previous) =>
              previous ?? LanguageProvider(repository),
        ),
        ProxyProvider<ApiClient, AuthRepository>(
          update: (_, api, _) => AuthRepository(api),
        ),
        ProxyProvider<ApiClient, GrossesseRepository>(
          update: (_, api, _) => GrossesseRepository(api),
        ),
        ProxyProvider<ApiClient, VaccinationRepository>(
          update: (_, api, _) => VaccinationRepository(api),
        ),
        ProxyProvider<ApiClient, ConseilRepository>(
          update: (_, api, _) => ConseilRepository(api),
        ),
        ProxyProvider<ApiClient, TabGuideRepository>(
          update: (_, api, _) => TabGuideRepository(api),
        ),
        ProxyProvider<ApiClient, AlerteRepository>(
          update: (_, api, _) => AlerteRepository(api),
        ),
        ProxyProvider<ApiClient, ContractionRepository>(
          update: (_, api, _) => ContractionRepository(api),
        ),
        ProxyProvider<ApiClient, EnfantRepository>(
          update: (_, api, _) => EnfantRepository(api),
        ),
        ProxyProvider<ApiClient, PlanningFamilialRepository>(
          update: (_, api, _) => PlanningFamilialRepository(api),
        ),
        ProxyProvider<ApiClient, RappelRepository>(
          update: (_, api, _) => RappelRepository(api),
        ),
        ProxyProvider<ApiClient, AssistantRepository>(
          update: (_, api, _) => AssistantRepository(api),
        ),
        ProxyProvider<ApiClient, NotificationRepository>(
          update: (_, api, _) => NotificationRepository(api),
        ),
        ProxyProvider<ApiClient, NutritionRepository>(
          update: (_, api, _) => NutritionRepository(api),
        ),
        ChangeNotifierProxyProvider<AuthRepository, AuthProvider>(
          create: (context) => AuthProvider(context.read<AuthRepository>()),
          update: (_, repository, previous) =>
              previous ?? AuthProvider(repository),
        ),
        ChangeNotifierProxyProvider<GrossesseRepository, GrossesseProvider>(
          create: (context) =>
              GrossesseProvider(context.read<GrossesseRepository>()),
          update: (_, repository, previous) =>
              previous ?? GrossesseProvider(repository),
        ),
        ChangeNotifierProxyProvider<VaccinationRepository, VaccinationProvider>(
          create: (context) =>
              VaccinationProvider(context.read<VaccinationRepository>()),
          update: (_, repository, previous) =>
              previous ?? VaccinationProvider(repository),
        ),
        ChangeNotifierProxyProvider<ConseilRepository, ConseilProvider>(
          create: (context) =>
              ConseilProvider(context.read<ConseilRepository>()),
          update: (_, repository, previous) =>
              previous ?? ConseilProvider(repository),
        ),
        ChangeNotifierProxyProvider<TabGuideRepository, TabGuideProvider>(
          create: (context) =>
              TabGuideProvider(context.read<TabGuideRepository>()),
          update: (_, repository, previous) =>
              previous ?? TabGuideProvider(repository),
        ),
        ChangeNotifierProxyProvider<AlerteRepository, AlerteProvider>(
          create: (context) => AlerteProvider(context.read<AlerteRepository>()),
          update: (_, repository, previous) =>
              previous ?? AlerteProvider(repository),
        ),
        ChangeNotifierProxyProvider<ContractionRepository, ContractionProvider>(
          create: (context) =>
              ContractionProvider(context.read<ContractionRepository>()),
          update: (_, repository, previous) =>
              previous ?? ContractionProvider(repository),
        ),
        ChangeNotifierProxyProvider<EnfantRepository, EnfantProvider>(
          create: (context) => EnfantProvider(context.read<EnfantRepository>()),
          update: (_, repository, previous) =>
              previous ?? EnfantProvider(repository),
        ),
        ChangeNotifierProxyProvider<
          PlanningFamilialRepository,
          PlanningFamilialProvider
        >(
          create: (context) => PlanningFamilialProvider(
            context.read<PlanningFamilialRepository>(),
          ),
          update: (_, repository, previous) =>
              previous ?? PlanningFamilialProvider(repository),
        ),
        ChangeNotifierProxyProvider<RappelRepository, RappelProvider>(
          create: (context) => RappelProvider(context.read<RappelRepository>()),
          update: (_, repository, previous) =>
              previous ?? RappelProvider(repository),
        ),
        ChangeNotifierProxyProvider<
          NotificationRepository,
          NotificationProvider
        >(
          create: (context) {
            final repository = context.read<NotificationRepository>();
            return NotificationProvider(
              repository,
              NotificationSync(
                repository,
                PhoneNotifier.instance,
                const SecureLastShownStore(),
              ),
            );
          },
          update: (_, _, previous) => previous!,
        ),
        ChangeNotifierProxyProvider<AssistantRepository, AssistantProvider>(
          create: (context) => AssistantProvider(
            context.read<AssistantRepository>(),
            readAloud: context.read<ReadAloudProvider>(),
          ),
          update: (context, repository, previous) =>
              previous ??
              AssistantProvider(
                repository,
                readAloud: context.read<ReadAloudProvider>(),
              ),
        ),
        ChangeNotifierProxyProvider<NutritionRepository, NutritionProvider>(
          create: (context) =>
              NutritionProvider(context.read<NutritionRepository>()),
          update: (_, repository, previous) =>
              previous ?? NutritionProvider(repository),
        ),
      ],
      child: Consumer<ThemeProvider>(
        builder: (context, themes, _) => MaterialApp(
          navigatorKey: _navigatorKey,
          debugShowCheckedModeBanner: false,
          title: 'Lahiyarouwa',
          theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: _seed)),
          darkTheme: ThemeData(
            colorScheme: ColorScheme.fromSeed(
              seedColor: _seed,
              brightness: Brightness.dark,
              surface: Palette.surface,
            ),
            scaffoldBackgroundColor: Palette.background,
          ),
          // Palette.dark (déjà réglé par ThemeProvider) décide, pour que les
          // couleurs écrites dans les écrans et le thème Material concordent.
          themeMode: themes.isDark ? ThemeMode.dark : ThemeMode.light,
          // L'interface est en français : sans ces délégués, les widgets
          // Material (calendriers, sélecteurs de date) s'affichent en anglais.
          locale: const Locale('fr'),
          supportedLocales: const [Locale('fr')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          builder: (context, child) =>
              _ThemeRebuilder(dark: themes.isDark, child: child!),
          home: const _AppRoot(),
        ),
      ),
    );
  }
}

/// Reconstruit tout l'arbre quand le thème change : les écrans lisent leurs
/// couleurs dans [Palette] et beaucoup de leurs widgets sont `const`, donc ne
/// se reconstruiraient pas d'eux-mêmes.
class _ThemeRebuilder extends StatefulWidget {
  const _ThemeRebuilder({required this.dark, required this.child});

  final bool dark;
  final Widget child;

  @override
  State<_ThemeRebuilder> createState() => _ThemeRebuilderState();
}

class _ThemeRebuilderState extends State<_ThemeRebuilder> {
  @override
  void didUpdateWidget(_ThemeRebuilder oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.dark != widget.dark) rebuildAllChildren(context);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Restaure la session au démarrage et choisit l'écran racine :
/// accueil (onboarding) si déconnectée, sinon l'espace connecté.
class _AppRoot extends StatefulWidget {
  const _AppRoot();

  @override
  State<_AppRoot> createState() => _AppRootState();
}

class _AppRootState extends State<_AppRoot> with WidgetsBindingObserver {
  late final AuthProvider _auth;
  late final LanguageProvider _languages;
  AuthStatus _lastStatus = AuthStatus.unknown;
  String _lastLangue = 'fr';

  /// Vérifie les nouvelles notifications tant que l'app est ouverte.
  static const _pollInterval = Duration(minutes: 5);
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _auth = context.read<AuthProvider>();
    context.read<ApiClient>().onUnauthorized = _auth.forceLogout;
    _auth.addListener(_onAuthChanged);
    _languages = context.read<LanguageProvider>();
    _languages.addListener(_onLanguageChanged);
    WidgetsBinding.instance.addObserver(this);
    _languages.load();
    // Contenu public : chargé même déconnecté (français d'abord, puis la
    // langue enregistrée via _onLanguageChanged).
    context.read<TabGuideProvider>().load();
    _auth.restoreSession();
  }

  /// Langue changée (n'importe quel écran) : contenus rechargés dans
  /// cette langue, lecture en cours arrêtée.
  void _onLanguageChanged() {
    final langue = _languages.current.langue;
    if (langue == _lastLangue) return;
    _lastLangue = langue;
    context.read<ReadAloudProvider>().stop();
    context.read<ConseilProvider>().changeLanguage(langue);
    context.read<NutritionProvider>().changeLanguage(langue);
    context.read<TabGuideProvider>().changeLanguage(langue);
  }

  @override
  void dispose() {
    _auth.removeListener(_onAuthChanged);
    _languages.removeListener(_onLanguageChanged);
    WidgetsBinding.instance.removeObserver(this);
    _poll?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Retour dans l'app : nouvelles notifications et rappels à jour.
    // Retour dans l'app : langues activées entre-temps par l'équipe.
    if (state == AppLifecycleState.resumed) _languages.refresh();
    if (state == AppLifecycleState.resumed &&
        _auth.status == AuthStatus.authenticated) {
      context.read<NotificationProvider>().sync();
      context.read<RappelProvider>().load();
    }
  }

  Future<void> _startNotifications() async {
    final notifications = context.read<NotificationProvider>();
    _poll?.cancel();
    _poll = Timer.periodic(_pollInterval, (_) => notifications.sync());
    try {
      await PhoneNotifier.instance.requestPermission();
      await BackgroundSync.start();
    } catch (_) {}
    await notifications.sync();
  }

  Future<void> _stopNotifications() async {
    _poll?.cancel();
    _poll = null;
    context.read<NotificationProvider>().reset();
    try {
      await BackgroundSync.stop();
      await const SecureLastShownStore().clear();
    } catch (_) {}
  }

  void _onAuthChanged() {
    final status = _auth.status;
    if (status == _lastStatus) return;
    final wasAuthenticated = _lastStatus == AuthStatus.authenticated;
    _lastStatus = status;

    _navigatorKey.currentState?.popUntil((route) => route.isFirst);
    if (status == AuthStatus.authenticated) {
      _languages.refresh();
      _loadUserData();
      _startNotifications();
    } else if (wasAuthenticated) {
      _stopNotifications();
      // Rien de la session précédente ne doit rester en mémoire.
      context.read<GrossesseProvider>().reset();
      context.read<VaccinationProvider>().reset();
      context.read<ConseilProvider>().reset();
      context.read<EnfantProvider>().reset();
      context.read<PlanningFamilialProvider>().reset();
      context.read<RappelProvider>().reset();
      context.read<NutritionProvider>().reset();
      context.read<AssistantProvider>().reset();
      context.read<ReadAloudProvider>().stop();
    }
  }

  Future<void> _loadUserData() async {
    final grossesse = context.read<GrossesseProvider>();
    final conseils = context.read<ConseilProvider>()
      ..langue = _languages.current.langue;
    context.read<NutritionProvider>().langue = _languages.current.langue;
    context.read<VaccinationProvider>().load();
    context.read<RappelProvider>().load();
    await grossesse.load();
    await conseils.load(semaine: grossesse.pregnancy?.semaine);
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    return switch (auth.status) {
      AuthStatus.unknown => const _Splash(),
      AuthStatus.unauthenticated => const WelcomePage(),
      // Mot de passe provisoire (compte créé par un agent) : à changer d'abord.
      AuthStatus.authenticated when auth.mustChangePassword =>
        const ChangePasswordPage(forced: true),
      // Compte sans accord enregistré au traitement de ses données de santé.
      AuthStatus.authenticated when auth.consentRequired => const ConsentPage(),
      AuthStatus.authenticated => _SignedIn(onRetry: _loadUserData),
    };
  }
}

/// Espace connecté : demande la DDR tant qu'aucune grossesse n'est
/// déclarée (sauf si « Plus tard »), puis affiche l'app.
class _SignedIn extends StatelessWidget {
  const _SignedIn({required this.onRetry});

  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final grossesse = context.watch<GrossesseProvider>();
    return switch (grossesse.status) {
      LoadStatus.initial || LoadStatus.loading => const _Splash(),
      LoadStatus.error => _LoadError(
        message: grossesse.errorMessage,
        onRetry: onRetry,
      ),
      LoadStatus.loaded =>
        grossesse.hasPregnancy || grossesse.ddrSkipped
            ? const HomePage()
            : const DdrPage(),
    };
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) => const AppLoaderPage();
}

class _LoadError extends StatelessWidget {
  const _LoadError({required this.message, required this.onRetry});

  final String? message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.wifi_off_rounded,
              size: 56,
              color: Palette.fg(0xFFD81B60),
            ),
            const SizedBox(height: 16),
            Text(
              message ?? 'Impossible de charger vos données.',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 15),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh_rounded),
              label: const Text('Réessayer'),
              style: ElevatedButton.styleFrom(
                backgroundColor: Palette.bg(0xFFD81B60),
                foregroundColor: Colors.white,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
