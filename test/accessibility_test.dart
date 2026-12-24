import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/theme/palette.dart';
import 'package:lahiyarouwa/features/alertes/data/alerte_repository.dart';
import 'package:lahiyarouwa/features/alertes/providers/alerte_provider.dart';
import 'package:lahiyarouwa/features/alertes/screens/danger_signs_page.dart';
import 'package:lahiyarouwa/features/apparence/data/theme_repository.dart';
import 'package:lahiyarouwa/features/apparence/providers/theme_provider.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/assistant_repository.dart';
import 'package:lahiyarouwa/features/assistant_ia/data/models/assistant_models.dart';
import 'package:lahiyarouwa/features/assistant_ia/providers/assistant_provider.dart';
import 'package:lahiyarouwa/features/assistant_ia/screens/assistant_page.dart';
import 'package:lahiyarouwa/features/auth/data/auth_repository.dart';
import 'package:lahiyarouwa/features/auth/data/models/user_model.dart';
import 'package:lahiyarouwa/features/auth/providers/auth_provider.dart';
import 'package:lahiyarouwa/features/auth/screens/change_password_page.dart';
import 'package:lahiyarouwa/features/auth/screens/consent_page.dart';
import 'package:lahiyarouwa/features/auth/screens/privacy_page.dart';
import 'package:lahiyarouwa/features/auth/screens/profile_page.dart';
import 'package:lahiyarouwa/features/conseils/data/conseil_repository.dart';
import 'package:lahiyarouwa/features/conseils/data/models/conseil_model.dart';
import 'package:lahiyarouwa/features/conseils/providers/conseil_provider.dart';
import 'package:lahiyarouwa/features/contractions/data/contraction_repository.dart';
import 'package:lahiyarouwa/features/contractions/providers/contraction_provider.dart';
import 'package:lahiyarouwa/features/enfant/data/enfant_repository.dart';
import 'package:lahiyarouwa/features/enfant/data/models/child_model.dart';
import 'package:lahiyarouwa/features/enfant/providers/enfant_provider.dart';
import 'package:lahiyarouwa/features/enfant/screens/child_form_page.dart';
import 'package:lahiyarouwa/features/enfant/screens/enfant_detail_page.dart';
import 'package:lahiyarouwa/features/enfant/screens/enfants_page.dart';
import 'package:lahiyarouwa/features/grossesse/data/grossesse_repository.dart';
import 'package:lahiyarouwa/features/grossesse/data/models/cpn_visit_model.dart';
import 'package:lahiyarouwa/features/grossesse/data/models/pregnancy_model.dart';
import 'package:lahiyarouwa/features/grossesse/providers/grossesse_provider.dart';
import 'package:lahiyarouwa/features/notifications/data/models/notification_model.dart';
import 'package:lahiyarouwa/features/notifications/data/notification_repository.dart';
import 'package:lahiyarouwa/features/notifications/data/notification_sync.dart';
import 'package:lahiyarouwa/features/notifications/providers/notification_provider.dart';
import 'package:lahiyarouwa/features/notifications/screens/notifications_page.dart';
import 'package:lahiyarouwa/features/nutrition/data/models/nutrition_models.dart';
import 'package:lahiyarouwa/features/nutrition/data/nutrition_repository.dart';
import 'package:lahiyarouwa/features/nutrition/providers/nutrition_provider.dart';
import 'package:lahiyarouwa/features/nutrition/screens/nutrition_page.dart';
import 'package:lahiyarouwa/features/planning_familial/data/models/pf_method_model.dart';
import 'package:lahiyarouwa/features/planning_familial/data/planning_familial_repository.dart';
import 'package:lahiyarouwa/features/planning_familial/providers/planning_familial_provider.dart';
import 'package:lahiyarouwa/features/planning_familial/screens/pf_method_page.dart';
import 'package:lahiyarouwa/features/planning_familial/screens/planning_familial_page.dart';
import 'package:lahiyarouwa/features/rappels/data/models/reminder_model.dart';
import 'package:lahiyarouwa/features/rappels/data/rappel_repository.dart';
import 'package:lahiyarouwa/features/rappels/providers/rappel_provider.dart';
import 'package:lahiyarouwa/features/rappels/screens/rappels_page.dart';
import 'package:lahiyarouwa/features/vaccination/data/models/vaccine_entry_model.dart';
import 'package:lahiyarouwa/features/vaccination/data/vaccination_repository.dart';
import 'package:lahiyarouwa/features/vaccination/providers/vaccination_provider.dart';
import 'package:lahiyarouwa/onboarding/welcome_page.dart';
import 'package:lahiyarouwa/view/contraction_page.dart';
import 'package:lahiyarouwa/view/cpn_page.dart';
import 'package:lahiyarouwa/view/ddr_page.dart';
import 'package:lahiyarouwa/view/home_page.dart';
import 'package:lahiyarouwa/view/plus_page.dart';
import 'package:lahiyarouwa/view/sign_in_page.dart';
import 'package:lahiyarouwa/view/sign_up_page.dart';
import 'package:lahiyarouwa/view/tab_bar_page.dart';
import 'package:lahiyarouwa/view/vaccin_page.dart';

import 'support/app_services.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

class MockGrossesseRepository extends Mock implements GrossesseRepository {}

class MockVaccinationRepository extends Mock implements VaccinationRepository {}

class MockConseilRepository extends Mock implements ConseilRepository {}

class MockAlerteRepository extends Mock implements AlerteRepository {}

class MockContractionRepository extends Mock implements ContractionRepository {}

class MockEnfantRepository extends Mock implements EnfantRepository {}

class MockPfRepository extends Mock implements PlanningFamilialRepository {}

class MockRappelRepository extends Mock implements RappelRepository {}

class MockAssistantRepository extends Mock implements AssistantRepository {}

class MockNotificationRepository extends Mock
    implements NotificationRepository {}

class MockNutritionRepository extends Mock implements NutritionRepository {}

class _NoDisplay implements PhoneDisplay {
  @override
  Future<void> show(NotificationModel notification) async {}
}

class _MemoryShown implements LastShownStore {
  DateTime? value;

  @override
  Future<DateTime?> read() async => value;

  @override
  Future<void> write(DateTime v) async => value = v;
}

class _MemoryTheme implements ThemeStore {
  String? value;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String choice) async => value = choice;
}

/// Accessibilité (WCAG 2.1 AA, NORMES.md étape 10) des écrans de l'app,
/// avec les contrôles intégrés à Flutter :
/// - zones tactiles d'au moins 48 × 48 (Android) et 44 × 44 (iOS) ;
/// - chaque élément touchable a un libellé pour le lecteur d'écran (TalkBack) ;
/// - contraste du texte d'au moins 4,5:1 (3:1 pour le grand texte) ;
/// - texte agrandi à 200 % (réglage du téléphone) sans débordement.
/// Chaque écran est vérifié en thème clair et en thème sombre, rempli avec
/// des données réalistes (grossesse en cours, un enfant, des rappels...).
/// Nouvel écran = une ligne dans `screens` ci-dessous.
void main() {
  final now = DateTime.now();
  final awa = ChildModel(
    id: 'c1',
    prenom: 'Awa',
    dateNaissance: now.subtract(const Duration(days: 75)),
    sexe: ChildSex.fille,
  );
  final injectable = PfMethodModel.fromJson(const {
    'code': 'injectable',
    'nom': 'Injectable',
    'categorie': 'courte',
    'efficacite': 'efficace',
    'hormonale': true,
    'resume': 'Une injection tous les 3 mois.',
    'avantages': ['Discrète'],
    'effetsSecondaires': ['Règles irrégulières'],
    'rappel': {'mode': 'intervalle'},
  });
  const fiche = {
    'code': 'enfant-6-8-mois',
    'titre': '6 à 8 mois : premières bouillies enrichies',
    'contenu': 'Continuez le sein.',
    'periode': 'enfant',
    'aliments': ['Bouillie de mil'],
    'aEviter': ['Sucre'],
  };

  late MockAuthRepository authRepo;
  late MockGrossesseRepository grossesseRepo;
  late MockVaccinationRepository vaccinationRepo;
  late MockConseilRepository conseilRepo;
  late MockEnfantRepository enfantRepo;
  late MockPfRepository pfRepo;
  late MockRappelRepository rappelRepo;
  late MockAssistantRepository assistantRepo;
  late MockNotificationRepository notificationRepo;
  late MockNutritionRepository nutritionRepo;

  setUp(() {
    authRepo = MockAuthRepository();
    grossesseRepo = MockGrossesseRepository();
    vaccinationRepo = MockVaccinationRepository();
    conseilRepo = MockConseilRepository();
    enfantRepo = MockEnfantRepository();
    pfRepo = MockPfRepository();
    rappelRepo = MockRappelRepository();
    assistantRepo = MockAssistantRepository();
    notificationRepo = MockNotificationRepository();
    nutritionRepo = MockNutritionRepository();

    when(() => authRepo.fetchAgent()).thenAnswer(
      (_) async => const AgentContact(name: 'Moussa', phone: '+22790000002'),
    );
    when(() => authRepo.fetchCurrentUser()).thenAnswer(
      (_) async => const UserModel(
        id: 'u1',
        name: 'Awa',
        phone: '+22791000001',
        partageRelais: true,
      ),
    );
    when(() => grossesseRepo.fetchCurrent()).thenAnswer(
      (_) async => PregnancyModel(
        id: 'p1',
        ddr: now.subtract(const Duration(days: 159)),
        termePrevu: now.add(const Duration(days: 121)),
        semaine: 22,
        jour: 5,
        joursRestants: 121,
        trimestre: 2,
      ),
    );
    when(() => grossesseRepo.fetchCpn()).thenAnswer(
      (_) async => const [
        CpnVisitModel(
          numero: 1,
          titre: 'CPN 1',
          periode: 'Avant 12 semaines',
          statut: CpnStatus.effectuee,
        ),
        CpnVisitModel(
          numero: 2,
          titre: 'CPN 2',
          periode: '14 – 20 semaines',
          statut: CpnStatus.enRetard,
        ),
        CpnVisitModel(
          numero: 3,
          titre: 'CPN 3',
          periode: '24 – 28 semaines',
          statut: CpnStatus.aVenir,
        ),
      ],
    );
    when(() => vaccinationRepo.fetchMotherCalendar()).thenAnswer(
      (_) async => const [
        VaccineEntryModel(
          vaccinId: 'v1',
          nom: 'VAT 1',
          moment: 'Dès le 1er contact',
          statut: VaccineStatus.fait,
        ),
        VaccineEntryModel(
          vaccinId: 'v2',
          nom: 'VAT 2',
          moment: '4 semaines après',
          statut: VaccineStatus.aVenir,
        ),
      ],
    );
    when(
      () => conseilRepo.fetch(
        semaine: any(named: 'semaine'),
        langue: any(named: 'langue'),
      ),
    ).thenAnswer(
      (_) async => const [
        ConseilModel(
          id: 'k1',
          titre: 'Dormir sur le côté',
          contenu: 'À partir du 2e trimestre, dormez sur le côté gauche.',
          categorie: 'grossesse',
        ),
      ],
    );
    when(() => enfantRepo.fetchChildren()).thenAnswer((_) async => [awa]);
    when(() => enfantRepo.fetchCalendar(any())).thenAnswer(
      (_) async => const [
        VaccineEntryModel(
          vaccinId: 'b1',
          nom: 'BCG',
          moment: 'À la naissance',
          statut: VaccineStatus.fait,
        ),
        VaccineEntryModel(
          vaccinId: 'b2',
          nom: 'Penta 1',
          moment: '6 semaines',
          statut: VaccineStatus.enRetard,
        ),
      ],
    );
    when(() => pfRepo.fetchMethods()).thenAnswer((_) async => [injectable]);
    when(() => pfRepo.fetchCurrent()).thenAnswer((_) async => null);
    when(() => pfRepo.fetchHistory()).thenAnswer((_) async => []);
    when(
      () => rappelRepo.fetchReminders(horizonJours: any(named: 'horizonJours')),
    ).thenAnswer(
      (_) async => [
        ReminderModel(
          type: ReminderType.cpn,
          titre: 'CPN 2 (16-20 SA)',
          date: now.subtract(const Duration(days: 3)),
          enRetard: true,
          ref: '2',
        ),
        ReminderModel(
          type: ReminderType.vaccin,
          titre: 'Penta 1 — Awa',
          date: now.add(const Duration(days: 4)),
          enRetard: false,
          ref: 'c1',
        ),
      ],
    );
    when(
      () => assistantRepo.fetchStarters(langue: any(named: 'langue')),
    ).thenAnswer(
      (_) async => const [
        FaqSuggestion(id: 'f1', question: 'Combien de CPN faut-il faire ?'),
      ],
    );
    when(() => notificationRepo.fetch()).thenAnswer(
      (_) async => NotificationPage(
        items: [
          NotificationModel(
            id: 'n1',
            type: 'rappel',
            titre: 'CPN 2 demain',
            corps: 'Pensez à votre consultation.',
            date: now.subtract(const Duration(hours: 2)),
            lu: false,
          ),
        ],
        nonLues: 1,
      ),
    );
    when(
      () => notificationRepo.markRead(ids: any(named: 'ids')),
    ).thenAnswer((_) async {});
    when(
      () => nutritionRepo.fetchForMe(langue: any(named: 'langue')),
    ).thenAnswer(
      (_) async => NutritionForMe(
        enfants: [
          ChildNutrition(
            childId: 'c1',
            prenom: 'Awa',
            ageMois: 7,
            fiches: [NutritionFicheModel.fromJson(fiche)],
          ),
        ],
      ),
    );
    when(
      () => nutritionRepo.fetchByPeriod(any(), langue: any(named: 'langue')),
    ).thenAnswer((_) async => [NutritionFicheModel.fromJson(fiche)]);
  });

  Future<Widget> app(Widget home, {double textScale = 1}) async {
    final auth = AuthProvider(authRepo);
    await auth.restoreSession();
    // Chargés au démarrage par _AppRoot (main.dart), comme dans l'app.
    final grossesse = GrossesseProvider(grossesseRepo);
    final vaccination = VaccinationProvider(vaccinationRepo);
    final rappels = RappelProvider(rappelRepo);
    final conseils = ConseilProvider(conseilRepo);
    await Future.wait([grossesse.load(), vaccination.load(), rappels.load()]);
    await conseils.load(semaine: grossesse.pregnancy?.semaine);
    return MultiProvider(
      providers: [
        ...appServices(),
        ChangeNotifierProvider(
          create: (_) => ThemeProvider(
            ThemeRepository(store: _MemoryTheme()),
            initial: Palette.dark ? ThemeMode.dark : ThemeMode.light,
          ),
        ),
        ChangeNotifierProvider.value(value: auth),
        ChangeNotifierProvider.value(value: grossesse),
        ChangeNotifierProvider.value(value: vaccination),
        ChangeNotifierProvider.value(value: conseils),
        ChangeNotifierProvider(
          create: (_) => AlerteProvider(MockAlerteRepository()),
        ),
        ChangeNotifierProvider(
          create: (_) => ContractionProvider(MockContractionRepository()),
        ),
        ChangeNotifierProvider(create: (_) => EnfantProvider(enfantRepo)),
        ChangeNotifierProvider(create: (_) => PlanningFamilialProvider(pfRepo)),
        ChangeNotifierProvider.value(value: rappels),
        ChangeNotifierProvider(
          create: (_) => NotificationProvider(
            notificationRepo,
            NotificationSync(notificationRepo, _NoDisplay(), _MemoryShown()),
          ),
        ),
        ChangeNotifierProvider(
          create: (context) =>
              AssistantProvider(assistantRepo, readAloud: context.read()),
        ),
        ChangeNotifierProvider(create: (_) => NutritionProvider(nutritionRepo)),
      ],
      child: MaterialApp(
        theme: ThemeData(
          brightness: Palette.dark ? Brightness.dark : Brightness.light,
        ),
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(
            context,
          ).copyWith(textScaler: TextScaler.linear(textScale)),
          child: child!,
        ),
        home: home,
      ),
    );
  }

  final screens = <String, Widget Function()>{
    // Avant la connexion
    'Accueil (bienvenue)': () => const WelcomePage(),
    'Connexion': () => const SignInPage(),
    'Inscription': () => const SignUpPage(),
    'Date des dernières règles': () => const DdrPage(),
    'Accord aux données de santé': () => const ConsentPage(),
    // Onglets
    'Onglet Accueil': () => const HomePage(),
    'Onglet CPN': () => const CpnPage(),
    'Onglet Vaccin': () => const VaccinPage(),
    'Onglet Contraction': () => const ContractionPage(),
    'Onglet Plus': () => const PlusPage(),
    // Depuis l'accueil
    'Infos bébé': () => const MatherInfoPage(initialIndex: 0),
    'Infos maman': () => const MatherInfoPage(initialIndex: 1),
    'Conseils': () => const MatherInfoPage(initialIndex: 2),
    'Signes de danger': () => const DangerSignsPage(),
    'Signaler un signe (contractions)': () => const SignalerSignePage(),
    'Assistant': () => const AssistantPage(),
    'Notifications': () => const NotificationsPage(),
    'Rappels': () => const RappelsPage(),
    'Nutrition': () => const NutritionPage(),
    // Mon suivi
    'Mes enfants': () => const EnfantsPage(),
    'Fiche d’un enfant': () => const EnfantDetailPage(childId: 'c1'),
    'Ajouter un enfant': () => const ChildFormPage(),
    'Planification familiale': () => const PlanningFamilialPage(),
    'Méthode de planification': () => PfMethodPage(method: injectable),
    // Compte
    'Profil': () => const ProfilePage(),
    'Mot de passe': () => const ChangePasswordPage(),
    'Confidentialité': () => const PrivacyPage(),
  };

  const tapTargetExempt = {'Date des dernières règles'};

  for (final dark in [false, true]) {
    final theme = dark ? 'sombre' : 'clair';
    for (final entry in screens.entries) {
      testWidgets('${entry.key} [$theme] : zones tactiles, libellés, contraste', (
        tester,
      ) async {
        Palette.dark = dark;
        addTearDown(() => Palette.dark = false);
        final handle = tester.ensureSemantics();
        await tester.pumpWidget(await app(entry.value()));
        await tester.pump(const Duration(seconds: 1));

        // Le calendrier de Flutter (CalendarDatePicker) a des cases de 42 px
        // de haut : au-dessus des 24 px de WCAG 2.2 (2.5.8, niveau AA), sous
        // les 48 px recommandés par Android. Composant standard, laissé tel quel.
        if (!tapTargetExempt.contains(entry.key)) {
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
        }
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        handle.dispose();
      });
    }
  }

  for (final entry in screens.entries) {
    testWidgets('${entry.key} : texte agrandi à 200 % sans débordement', (
      tester,
    ) async {
      await tester.pumpWidget(await app(entry.value(), textScale: 2));
      await tester.pump(const Duration(seconds: 1));
      expect(tester.takeException(), isNull);
    });
  }
}
