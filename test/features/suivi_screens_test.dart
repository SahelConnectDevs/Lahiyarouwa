import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/features/enfant/data/enfant_repository.dart';
import 'package:lahiyarouwa/features/enfant/data/models/child_model.dart';
import 'package:lahiyarouwa/features/enfant/providers/enfant_provider.dart';
import 'package:lahiyarouwa/features/enfant/screens/enfant_detail_page.dart';
import 'package:lahiyarouwa/features/enfant/screens/enfants_page.dart';
import 'package:lahiyarouwa/features/planning_familial/data/models/pf_method_model.dart';
import 'package:lahiyarouwa/features/planning_familial/data/models/pf_record_model.dart';
import 'package:lahiyarouwa/features/planning_familial/data/planning_familial_repository.dart';
import 'package:lahiyarouwa/features/planning_familial/providers/planning_familial_provider.dart';
import 'package:lahiyarouwa/features/planning_familial/screens/planning_familial_page.dart';
import 'package:lahiyarouwa/features/rappels/data/rappel_repository.dart';
import 'package:lahiyarouwa/features/rappels/providers/rappel_provider.dart';
import 'package:lahiyarouwa/features/vaccination/data/models/vaccine_entry_model.dart';

class MockEnfantRepository extends Mock implements EnfantRepository {}

class MockPfRepository extends Mock implements PlanningFamilialRepository {}

class MockRappelRepository extends Mock implements RappelRepository {}

/// Écrans « Mon suivi » (enfants, planification familiale) : rendu initial,
/// liste vide, erreur.
void main() {
  late MockEnfantRepository enfants;
  late MockPfRepository pf;

  Widget app(Widget home) => MultiProvider(
    providers: [
      ChangeNotifierProvider(create: (_) => EnfantProvider(enfants)),
      ChangeNotifierProvider(create: (_) => PlanningFamilialProvider(pf)),
      ChangeNotifierProvider(
        create: (_) => RappelProvider(MockRappelRepository()),
      ),
    ],
    child: MaterialApp(home: home),
  );

  final awa = ChildModel(
    id: 'c1',
    prenom: 'Awa',
    dateNaissance: DateTime.now().subtract(const Duration(days: 75)),
    sexe: ChildSex.fille,
  );

  setUp(() {
    enfants = MockEnfantRepository();
    pf = MockPfRepository();
  });

  group('EnfantsPage', () {
    testWidgets('liste vide : invite à ajouter un enfant', (tester) async {
      when(() => enfants.fetchChildren()).thenAnswer((_) async => []);
      await tester.pumpWidget(app(const EnfantsPage()));
      await tester.pumpAndSettle();
      expect(find.text('Aucun enfant enregistré'), findsOneWidget);
      expect(find.text('Ajouter un enfant'), findsOneWidget);
    });

    testWidgets('affiche les enfants', (tester) async {
      when(() => enfants.fetchChildren()).thenAnswer((_) async => [awa]);
      await tester.pumpWidget(app(const EnfantsPage()));
      await tester.pumpAndSettle();
      expect(find.text('Awa'), findsOneWidget);
      expect(find.text('Ajouter'), findsOneWidget);
    });

    testWidgets('erreur réseau : Réessayer', (tester) async {
      when(
        () => enfants.fetchChildren(),
      ).thenThrow(const NetworkException('Pas de connexion.'));
      await tester.pumpWidget(app(const EnfantsPage()));
      await tester.pumpAndSettle();
      expect(find.text('Pas de connexion.'), findsOneWidget);
      expect(find.text('Réessayer'), findsOneWidget);
    });
  });

  testWidgets(
    'EnfantDetailPage ouverte depuis un rappel charge les enfants et le carnet',
    (tester) async {
      when(() => enfants.fetchChildren()).thenAnswer((_) async => [awa]);
      when(() => enfants.fetchCalendar('c1')).thenAnswer(
        (_) async => const [
          VaccineEntryModel(
            vaccinId: 'v1',
            nom: 'BCG',
            moment: 'À la naissance',
            statut: VaccineStatus.enRetard,
          ),
        ],
      );
      await tester.pumpWidget(app(const EnfantDetailPage(childId: 'c1')));
      await tester.pumpAndSettle();
      expect(find.text('Awa'), findsOneWidget);
      expect(find.text('BCG'), findsOneWidget);
      expect(find.text('En retard'), findsOneWidget);
      expect(find.text('Vaccin reçu'), findsOneWidget);
    },
  );

  group('PlanningFamilialPage', () {
    final injectable = PfMethodModel.fromJson(const {
      'code': 'injectable',
      'nom': 'Injectable',
      'categorie': 'courte',
      'efficacite': 'efficace',
      'rappel': {'mode': 'intervalle'},
    });

    testWidgets('méthode en cours et son prochain rappel', (tester) async {
      final current = PfRecordModel(
        id: 'r1',
        enCours: true,
        methode: injectable,
        dateDebut: DateTime(2026, 9, 9),
        prochainRappel: PfReminderModel(
          mode: RappelMode.intervalle,
          echeance: DateTime(2026, 12, 9),
          joursRestants: 10,
          enRetard: false,
          aPrevoir: false,
        ),
      );
      when(() => pf.fetchMethods()).thenAnswer((_) async => [injectable]);
      when(() => pf.fetchCurrent()).thenAnswer((_) async => current);
      when(() => pf.fetchHistory()).thenAnswer((_) async => [current]);

      await tester.pumpWidget(app(const PlanningFamilialPage()));
      await tester.pumpAndSettle();

      expect(find.text('Ma méthode'), findsWidgets);
      expect(find.text('Prochaine injection : Dans 10 jours'), findsOneWidget);
      expect(find.text('Injection faite'), findsOneWidget);
    });

    testWidgets('sans méthode : texte d\'introduction', (tester) async {
      when(() => pf.fetchMethods()).thenAnswer((_) async => [injectable]);
      when(() => pf.fetchCurrent()).thenAnswer((_) async => null);
      when(() => pf.fetchHistory()).thenAnswer((_) async => []);

      await tester.pumpWidget(app(const PlanningFamilialPage()));
      await tester.pumpAndSettle();

      expect(find.textContaining('Découvrez les méthodes'), findsOneWidget);
      expect(find.text('Injectable'), findsOneWidget);
    });
  });
}
