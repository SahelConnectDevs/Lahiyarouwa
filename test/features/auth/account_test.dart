import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:provider/provider.dart';

import 'package:lahiyarouwa/core/errors/app_exception.dart';
import 'package:lahiyarouwa/core/network/api_client.dart';
import 'package:lahiyarouwa/features/auth/data/auth_repository.dart';
import 'package:lahiyarouwa/features/auth/data/models/user_model.dart';
import 'package:lahiyarouwa/features/auth/providers/auth_provider.dart';
import 'package:lahiyarouwa/features/auth/screens/change_password_page.dart';
import 'package:lahiyarouwa/features/auth/screens/consent_page.dart';
import 'package:lahiyarouwa/features/auth/screens/privacy_page.dart';
import 'package:lahiyarouwa/features/auth/screens/profile_page.dart';
import 'package:lahiyarouwa/view/sign_up_page.dart';

import '../../support/app_services.dart';

class MockApiClient extends Mock implements ApiClient {}

class MockAuthRepository extends Mock implements AuthRepository {}

Response<dynamic> ok(dynamic data) => Response(
  requestOptions: RequestOptions(path: ''),
  data: data,
);

const userJson = {
  'id': 'u1',
  'name': 'Awa Issa',
  'phone': '+22791000001',
  'email': null,
  'birthDate': null,
  'role': 'user',
  'partageRelais': true,
  'mustChangePassword': false,
};

const awa = UserModel(id: 'u1', name: 'Awa Issa', phone: '+22791000001');

void main() {
  setUpAll(() => registerFallbackValue(DateTime(2026)));

  group('UserModel', () {
    test('lit le consentement et le mot de passe provisoire', () {
      final user = UserModel.fromJson({
        ...userJson,
        'mustChangePassword': true,
        'birthDate': '1998-04-02T00:00:00.000Z',
      });
      expect(user.partageRelais, isTrue);
      expect(user.mustChangePassword, isTrue);
      expect(user.birthDate?.year, 1998);
      expect(user.consentementRequis, isFalse);
      expect(
        UserModel.fromJson({
          ...userJson,
          'consentementRequis': true,
        }).consentementRequis,
        isTrue,
      );
    });
  });

  group('AuthRepository (compte)', () {
    late MockApiClient api;
    late AuthRepository repository;

    setUp(() {
      api = MockApiClient();
      repository = AuthRepository(api);
    });

    test(
      'updateProfile : n’envoie que les champs modifiés, null pour effacer',
      () async {
        when(
          () => api.patch('/auth/me', data: any(named: 'data')),
        ).thenAnswer((_) async => ok(userJson));

        await repository.updateProfile(name: 'Awa', clearEmail: true);
        await repository.updateProfile(partageRelais: false);

        verify(
          () => api.patch('/auth/me', data: {'name': 'Awa', 'email': null}),
        ).called(1);
        verify(
          () => api.patch('/auth/me', data: {'partageRelais': false}),
        ).called(1);
      },
    );

    test(
      'updateProfile : envoie le mot de passe actuel pour changer d’e-mail',
      () async {
        when(
          () => api.patch('/auth/me', data: any(named: 'data')),
        ).thenAnswer((_) async => ok(userJson));

        await repository.updateProfile(
          email: 'awa@example.com',
          currentPassword: 'secret1',
        );

        verify(
          () => api.patch(
            '/auth/me',
            data: {'email': 'awa@example.com', 'currentPassword': 'secret1'},
          ),
        ).called(1);
      },
    );

    test('changePassword enregistre le nouveau token', () async {
      when(
        () => api.post('/auth/me/password', data: any(named: 'data')),
      ).thenAnswer((_) async => ok({'token': 'nouveau', 'user': userJson}));
      when(() => api.saveToken(any())).thenAnswer((_) async {});

      await repository.changePassword(
        currentPassword: 'ancien',
        newPassword: 'nouveau-mdp',
      );

      verify(() => api.saveToken('nouveau')).called(1);
    });

    test('deleteAccount envoie le mot de passe puis efface le token', () async {
      when(
        () => api.delete('/auth/me', data: any(named: 'data')),
      ).thenAnswer((_) async => ok(null));
      when(() => api.clearToken()).thenAnswer((_) async {});

      await repository.deleteAccount('secret');

      verify(
        () => api.delete('/auth/me', data: {'password': 'secret'}),
      ).called(1);
      verify(() => api.clearToken()).called(1);
    });

    test('giveConsent envoie l’accord et renvoie le profil', () async {
      when(
        () => api.post('/auth/me/consentement', data: any(named: 'data')),
      ).thenAnswer((_) async => ok(userJson));

      final user = await repository.giveConsent();

      expect(user.id, 'u1');
      verify(
        () => api.post('/auth/me/consentement', data: {'consentement': true}),
      ).called(1);
    });

    test('fetchAgent : null sans agent', () async {
      when(() => api.get('/auth/me/agent')).thenAnswer((_) async => ok(null));
      expect(await repository.fetchAgent(), isNull);
    });
  });

  group('AuthProvider (compte)', () {
    late MockAuthRepository repository;
    late AuthProvider provider;

    setUp(() async {
      repository = MockAuthRepository();
      provider = AuthProvider(repository);
      when(() => repository.fetchCurrentUser()).thenAnswer(
        (_) async =>
            const UserModel(id: 'u1', name: 'Awa', mustChangePassword: true),
      );
      await provider.restoreSession();
    });

    test('mot de passe provisoire : changé puis levé', () async {
      expect(provider.mustChangePassword, isTrue);
      when(
        () => repository.changePassword(
          currentPassword: any(named: 'currentPassword'),
          newPassword: any(named: 'newPassword'),
        ),
      ).thenAnswer((_) async => awa);

      final ok = await provider.changePassword(
        currentPassword: '12345678',
        newPassword: 'mon-mdp',
      );

      expect(ok, isTrue);
      expect(provider.mustChangePassword, isFalse);
    });

    test(
      'mauvais mot de passe : erreur par champ, toujours connectée',
      () async {
        when(
          () => repository.changePassword(
            currentPassword: any(named: 'currentPassword'),
            newPassword: any(named: 'newPassword'),
          ),
        ).thenThrow(
          const ValidationException('Données invalides.', {
            'currentPassword': 'Mot de passe actuel incorrect.',
          }),
        );

        final ok = await provider.changePassword(
          currentPassword: 'faux',
          newPassword: 'mon-mdp',
        );

        expect(ok, isFalse);
        expect(provider.fieldErrors['currentPassword'], isNotNull);
        expect(provider.status, AuthStatus.authenticated);
      },
    );

    test('suppression du compte : session fermée', () async {
      when(() => repository.deleteAccount('secret')).thenAnswer((_) async {});
      expect(await provider.deleteAccount('secret'), isTrue);
      expect(provider.status, AuthStatus.unauthenticated);
      expect(provider.currentUser, isNull);
    });

    test('accord aux données de santé : demandé puis levé', () async {
      when(() => repository.fetchCurrentUser()).thenAnswer(
        (_) async =>
            const UserModel(id: 'u1', name: 'Awa', consentementRequis: true),
      );
      await provider.restoreSession();
      expect(provider.consentRequired, isTrue);
      when(() => repository.giveConsent()).thenAnswer((_) async => awa);

      expect(await provider.giveConsent(), isTrue);
      expect(provider.consentRequired, isFalse);
    });

    test('consentement au partage mis à jour', () async {
      when(() => repository.updateProfile(partageRelais: true)).thenAnswer(
        (_) async =>
            const UserModel(id: 'u1', name: 'Awa', partageRelais: true),
      );
      expect(await provider.setPartageRelais(true), isTrue);
      expect(provider.currentUser?.partageRelais, isTrue);
    });
  });

  group('Écrans du compte', () {
    late MockAuthRepository repository;

    Future<AuthProvider> signedIn(UserModel user) async {
      repository = MockAuthRepository();
      when(() => repository.fetchCurrentUser()).thenAnswer((_) async => user);
      when(() => repository.fetchAgent()).thenAnswer(
        (_) async => const AgentContact(name: 'Moussa', phone: '+22790000002'),
      );
      final provider = AuthProvider(repository);
      await provider.restoreSession();
      return provider;
    }

    testWidgets('changement forcé : pas de retour, déconnexion proposée', (
      tester,
    ) async {
      final auth = await signedIn(
        const UserModel(id: 'u1', name: 'Awa', mustChangePassword: true),
      );
      await tester.pumpWidget(
        ChangeNotifierProvider.value(
          value: auth,
          child: const MaterialApp(home: ChangePasswordPage(forced: true)),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Mot de passe provisoire'), findsOneWidget);
      expect(find.text('Se déconnecter'), findsOneWidget);
      expect(find.byType(BackButton), findsNothing);

      await tester.tap(find.text('Changer le mot de passe'));
      await tester.pumpAndSettle();
      expect(find.text('Requis.'), findsOneWidget);
    });

    testWidgets('accord aux données de santé : écran racine, accepter', (
      tester,
    ) async {
      final auth = await signedIn(
        const UserModel(id: 'u1', name: 'Awa', consentementRequis: true),
      );
      when(() => repository.giveConsent()).thenAnswer((_) async => awa);
      await tester.pumpWidget(
        MultiProvider(
          providers: [
            ...appServices(),
            ChangeNotifierProvider.value(value: auth),
          ],
          child: const MaterialApp(home: ConsentPage()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text(consentText), findsOneWidget);
      expect(find.text('Se déconnecter'), findsOneWidget);
      expect(find.byType(BackButton), findsNothing);

      await tester.tap(find.byKey(const Key('consent-accept')));
      await tester.pumpAndSettle();
      verify(() => repository.giveConsent()).called(1);
      expect(auth.consentRequired, isFalse);
    });

    testWidgets('inscription : la case d’accord est obligatoire', (
      tester,
    ) async {
      repository = MockAuthRepository();
      final auth = AuthProvider(repository);
      await tester.pumpWidget(
        ChangeNotifierProvider.value(
          value: auth,
          child: const MaterialApp(home: SignUpPage()),
        ),
      );
      expect(find.text(consentText), findsOneWidget);

      Future<void> submit() async {
        await tester.ensureVisible(find.text("S'inscrire"));
        await tester.tap(find.text("S'inscrire"));
      }

      await submit();
      await tester.pump();
      expect(
        find.text('Votre accord est nécessaire pour créer le compte.'),
        findsOneWidget,
      );

      await tester.ensureVisible(find.byType(Checkbox));
      await tester.tap(find.byType(Checkbox));
      await submit();
      await tester.pump();
      expect(
        find.text('Votre accord est nécessaire pour créer le compte.'),
        findsNothing,
      );
      verifyNever(
        () => repository.register(
          name: any(named: 'name'),
          phone: any(named: 'phone'),
          password: any(named: 'password'),
          birthDate: any(named: 'birthDate'),
        ),
      );
    });

    testWidgets(
      'confidentialité : interrupteur de partage avec le nom de l’agent',
      (tester) async {
        final auth = await signedIn(
          const UserModel(id: 'u1', name: 'Awa', partageRelais: true),
        );
        await tester.pumpWidget(
          ChangeNotifierProvider.value(
            value: auth,
            child: const MaterialApp(home: PrivacyPage()),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text('Partager mon suivi avec Moussa'), findsOneWidget);
        expect(tester.widget<Switch>(find.byType(Switch)).value, isTrue);
        expect(
          find.text('Supprimer mon compte et mes données'),
          findsOneWidget,
        );
      },
    );

    testWidgets('profil : mot de passe demandé seulement si l’e-mail change', (
      tester,
    ) async {
      final auth = await signedIn(const UserModel(id: 'u1', name: 'Awa'));
      await tester.pumpWidget(
        ChangeNotifierProvider.value(
          value: auth,
          child: const MaterialApp(home: ProfilePage()),
        ),
      );
      await tester.pumpAndSettle();
      final password = find.byKey(const Key('profile-current-password'));
      expect(password, findsNothing);

      await tester.enterText(
        find.widgetWithText(TextFormField, 'E-mail (facultatif)'),
        'awa@example.com',
      );
      await tester.pump();
      expect(password, findsOneWidget);
    });
  });
}
