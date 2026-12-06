// Création de comptes et mots de passe provisoires depuis l'admin-web.
import request from 'supertest';

import { LoginChallenge } from '../src/models/LoginChallenge';
import { PasswordReset } from '../src/models/PasswordReset';
import { User } from '../src/models/User';
import * as mailService from '../src/services/mail.service';
import { testOutbox } from '../src/services/mail.service';
import { AppError } from '../src/utils/AppError';
import {
  app,
  bearer,
  createAdmin,
  lastLoginCode,
  loginAdmin,
  registerRelais,
  registerUser,
  useTestDatabase,
} from './helpers';

useTestDatabase();

/** Jeton du dernier lien « créer mon mot de passe » envoyé à cette adresse. */
function invitationToken(email: string): string {
  const mail = [...testOutbox].reverse().find((m) => m.to === email);
  const token = mail?.text.match(/definir-mot-de-passe#([\w-]+)/)?.[1];
  if (!token) throw new Error(`Aucune invitation envoyée à ${email}`);
  return token;
}

describe('POST /api/admin/users', () => {
  it('crée une bénéficiaire avec un mot de passe provisoire à 8 chiffres, utilisable pour se connecter', async () => {
    const admin = await loginAdmin();
    const response = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Awa', phone: '90 11 22 33', role: 'user', secteur: 'Tillabéri' });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({
      name: 'Awa',
      phone: '+22790112233',
      role: 'user',
      secteur: 'Tillabéri',
      mustChangePassword: true,
      partageRelais: false,
    });
    expect(response.body.temporaryPassword).toMatch(/^\d{8}$/);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ phone: '90112233', password: response.body.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.user.mustChangePassword).toBe(true);

    // Le changement de mot de passe lève l'obligation.
    const changed = await request(app)
      .post('/api/auth/me/password')
      .set(bearer(login.body.token))
      .send({ currentPassword: response.body.temporaryPassword, newPassword: 'mon-secret' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);
  });

  it('crée une bénéficiaire rattachée à un agent, sans consentement au partage', async () => {
    const admin = await loginAdmin();
    const agent = await registerRelais();
    const response = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Fatouma', phone: '91000099', role: 'user', relais: agent.userId });
    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ relais: agent.userId, partageRelais: false });
  });

  it("refuse un numéro déjà inscrit (422 sur phone) et un agent qui n'en est pas un", async () => {
    const admin = await loginAdmin();
    const existing = await registerUser({ phone: '90777777' });

    const dup = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'X', phone: '+227 90 77 77 77', role: 'user' });
    expect(dup.status).toBe(422);
    expect(dup.body.errors).toHaveProperty('phone');

    const notAgent = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Y', phone: '90777778', role: 'user', relais: existing.userId });
    expect(notAgent.status).toBe(422);
    expect(notAgent.body.errors).toHaveProperty('relais');
  });

  it("ne permet pas de choisir le consentement à la place de l'utilisatrice", async () => {
    const admin = await loginAdmin();
    const withConsent = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Z', phone: '90777779', role: 'user', partageRelais: true, mustChangePassword: false });
    expect(withConsent.status).toBe(201);
    expect(withConsent.body.user).toMatchObject({ partageRelais: false, mustChangePassword: true });
  });

  it('envoie un lien pour créer son mot de passe quand le compte a un e-mail, sans mot de passe provisoire', async () => {
    const admin = await loginAdmin();
    const response = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Aïcha', phone: '90445566', role: 'user', email: 'aicha@example.com' });
    expect(response.status).toBe(201);
    expect(response.body.temporaryPassword).toBeUndefined();
    expect(response.body.invitation.email).toBe('aicha@example.com');
    expect(response.body.user.mustChangePassword).toBe(false);

    const mail = testOutbox.at(-1)!;
    expect(mail.subject).toContain('Créez votre mot de passe');
    expect(mail.text).toContain('https://admin.lahiyarouwadayaro.com/definir-mot-de-passe#');
    expect(mail.text).toContain('application mobile');

    const set = await request(app)
      .post('/api/auth/password/reset')
      .send({ token: invitationToken('aicha@example.com'), newPassword: 'mon-secret' });
    expect(set.status).toBe(200);
    expect(set.body).toMatchObject({ role: 'user', invitation: true });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ phone: '90445566', password: 'mon-secret' });
    expect(login.status).toBe(200);
    expect(login.body.user.mustChangePassword).toBe(false);

    // Lien à usage unique.
    const again = await request(app)
      .post('/api/auth/password/reset')
      .send({ token: invitationToken('aicha@example.com'), newPassword: 'autre-secret' });
    expect(again.status).toBe(400);
  });

  it('crée un administrateur (e-mail obligatoire) qui se connecte avec le code après avoir choisi son mot de passe', async () => {
    const admin = await loginAdmin();
    const noEmail = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Zara', phone: '90777779', role: 'admin' });
    expect(noEmail.status).toBe(422);
    expect(noEmail.body.errors).toHaveProperty('email');

    const created = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Zara', phone: '90777779', role: 'admin', email: 'zara@example.com' });
    expect(created.status).toBe(201);
    expect(created.body.user.role).toBe('admin');
    expect(testOutbox.at(-1)!.text).toContain('administrateur');

    await request(app)
      .post('/api/auth/password/reset')
      .send({ token: invitationToken('zara@example.com'), newPassword: 'admin-secret' })
      .expect(200);
    const first = await request(app)
      .post('/api/auth/login')
      .send({ email: 'zara@example.com', password: 'admin-secret' });
    expect(first.body).toMatchObject({ mfaRequired: true });
  });

  it("donne un mot de passe provisoire si le lien n'a pas pu être envoyé", async () => {
    const admin = await loginAdmin();
    const spy = jest
      .spyOn(mailService, 'sendMail')
      .mockRejectedValueOnce(AppError.unavailable('SMTP en panne'));
    try {
      const response = await request(app)
        .post('/api/admin/users')
        .set(bearer(admin.token))
        .send({ name: 'Kadi', phone: '90556677', role: 'relais', email: 'kadi@example.com' });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ invitationFailed: true });
      expect(response.body.temporaryPassword).toMatch(/^\d{8}$/);
      expect(response.body.user.mustChangePassword).toBe(true);
      expect(await PasswordReset.countDocuments()).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('refuse un rôle inconnu', async () => {
    const admin = await loginAdmin();
    const response = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'X', phone: '90777781', role: 'superadmin', email: 'x@example.com' });
    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('role');
  });

  it('est réservé aux admins', async () => {
    const agent = await registerRelais();
    const response = await request(app)
      .post('/api/admin/users')
      .set(bearer(agent.token))
      .send({ name: 'X', phone: '90777780', role: 'user' });
    expect(response.status).toBe(403);
  });
});

describe('POST /api/admin/users/:id/password-link', () => {
  it("renvoie un lien sans toucher au mot de passe actuel tant qu'il n'est pas utilisé", async () => {
    const admin = await loginAdmin();
    const agent = await registerRelais();
    await User.updateOne({ _id: agent.userId }, { email: 'agent-lien@example.com' });

    const response = await request(app)
      .post(`/api/admin/users/${agent.userId}/password-link`)
      .set(bearer(admin.token));
    expect(response.status).toBe(200);
    expect(response.body.email).toBe('agent-lien@example.com');
    expect(await PasswordReset.countDocuments({ user: agent.userId, invitation: true })).toBe(1);
    // L'ancienne session marche toujours.
    expect((await request(app).get('/api/auth/me').set(bearer(agent.token))).status).toBe(200);
  });

  it('refuse un compte sans e-mail (422) et son propre compte (403)', async () => {
    const admin = await loginAdmin();
    const user = await registerUser({ phone: '90999111' });
    const noEmail = await request(app)
      .post(`/api/admin/users/${user.userId}/password-link`)
      .set(bearer(admin.token));
    expect(noEmail.status).toBe(422);

    const self = await request(app)
      .post(`/api/admin/users/${admin.userId}/password-link`)
      .set(bearer(admin.token));
    expect(self.status).toBe(403);
  });
});

describe('POST /api/admin/users/:id/reset-password', () => {
  it("remplace le mot de passe, déconnecte l'utilisatrice et l'oblige à le changer", async () => {
    const admin = await loginAdmin();
    const user = await registerUser({ phone: '90888888' });

    const response = await request(app)
      .post(`/api/admin/users/${user.userId}/reset-password`)
      .set(bearer(admin.token));
    expect(response.status).toBe(200);
    expect(response.body.temporaryPassword).toMatch(/^\d{8}$/);

    // L'ancienne session et l'ancien mot de passe ne marchent plus.
    expect((await request(app).get('/api/auth/me').set(bearer(user.token))).status).toBe(401);
    const old = await request(app).post('/api/auth/login').send({ phone: '90888888', password: 'secret1' });
    expect(old.status).toBe(401);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ phone: '90888888', password: response.body.temporaryPassword });
    expect(login.status).toBe(200);
    expect(login.body.user.mustChangePassword).toBe(true);
  });

  it('annule les connexions admin en attente de code', async () => {
    const admin = await loginAdmin();
    const email = await createAdmin();
    await request(app).post('/api/auth/login').send({ email, password: 'admin-password' });
    const other = await User.findOne({ email });
    expect(await LoginChallenge.countDocuments({ user: other!._id })).toBe(1);

    await request(app)
      .post(`/api/admin/users/${other!.id}/reset-password`)
      .set(bearer(admin.token))
      .expect(200);
    expect(await LoginChallenge.countDocuments({ user: other!._id })).toBe(0);
  });

  it('refuse de réinitialiser son propre compte, et répond 404 pour un compte inconnu', async () => {
    const admin = await loginAdmin();
    const self = await request(app)
      .post(`/api/admin/users/${admin.userId}/reset-password`)
      .set(bearer(admin.token));
    expect(self.status).toBe(403);

    const unknown = await request(app)
      .post('/api/admin/users/64b7f0000000000000000000/reset-password')
      .set(bearer(admin.token));
    expect(unknown.status).toBe(404);
  });
});

describe('Garde-fous de rôle et de mot de passe', () => {
  it('refuse de promouvoir admin un compte sans e-mail (pas de code de connexion possible)', async () => {
    const admin = await loginAdmin();
    const user = await registerUser();
    const response = await request(app)
      .patch(`/api/admin/users/${user.userId}`)
      .set(bearer(admin.token))
      .send({ role: 'admin' });
    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('role');
  });

  it("refuse un nouveau mot de passe identique à l'actuel", async () => {
    const user = await registerUser();
    const response = await request(app)
      .post('/api/auth/me/password')
      .set(bearer(user.token))
      .send({ currentPassword: 'secret1', newPassword: 'secret1' });
    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('newPassword');
  });
});

describe('Agents communautaires : e-mail et code de connexion', () => {
  it("exige un e-mail pour créer un agent, puis l'agent se connecte par e-mail avec un code", async () => {
    const admin = await loginAdmin();
    const noEmail = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Moussa', phone: '90121212', role: 'relais' });
    expect(noEmail.status).toBe(422);
    expect(noEmail.body.errors).toHaveProperty('email');

    const created = await request(app)
      .post('/api/admin/users')
      .set(bearer(admin.token))
      .send({ name: 'Moussa', phone: '90121212', role: 'relais', email: 'Moussa@Example.com' });
    expect(created.status).toBe(201);
    expect(created.body.user.email).toBe('moussa@example.com');
    expect(created.body.invitation.email).toBe('moussa@example.com');

    await request(app)
      .post('/api/auth/password/reset')
      .send({ token: invitationToken('moussa@example.com'), newPassword: 'agent-secret' })
      .expect(200);
    const first = await request(app)
      .post('/api/auth/login')
      .send({ email: 'moussa@example.com', password: 'agent-secret' });
    expect(first.body).toMatchObject({ mfaRequired: true });
    expect(first.body.token).toBeUndefined();

    const verified = await request(app)
      .post('/api/auth/login/verify')
      .send({ challengeToken: first.body.challengeToken, code: lastLoginCode('moussa@example.com') });
    expect(verified.status).toBe(200);
    expect(verified.body.user).toMatchObject({ role: 'relais', mustChangePassword: false });

    // Le code est aussi demandé si l'agent saisit son téléphone.
    const byPhone = await request(app)
      .post('/api/auth/login')
      .send({ phone: '90121212', password: 'agent-secret' });
    expect(byPhone.body).toMatchObject({ mfaRequired: true });
  });

  it("permet à l'admin d'ajouter un e-mail à un agent existant, mais pas de le retirer", async () => {
    const admin = await loginAdmin();
    const agent = await registerRelais();

    const added = await request(app)
      .patch(`/api/admin/users/${agent.userId}`)
      .set(bearer(admin.token))
      .send({ email: 'agent@example.com' });
    expect(added.status).toBe(200);
    expect(added.body.email).toBe('agent@example.com');

    const removed = await request(app)
      .patch(`/api/admin/users/${agent.userId}`)
      .set(bearer(admin.token))
      .send({ email: null });
    expect(removed.status).toBe(422);
    expect(removed.body.errors).toHaveProperty('email');
  });

  it('refuse de passer un compte sans e-mail en agent, et un e-mail déjà utilisé', async () => {
    const admin = await loginAdmin();
    const user = await registerUser();
    const promote = await request(app)
      .patch(`/api/admin/users/${user.userId}`)
      .set(bearer(admin.token))
      .send({ role: 'relais' });
    expect(promote.status).toBe(422);
    expect(promote.body.errors).toHaveProperty('role');

    // E-mail + rôle dans la même requête : accepté.
    const both = await request(app)
      .patch(`/api/admin/users/${user.userId}`)
      .set(bearer(admin.token))
      .send({ role: 'relais', email: 'nouvel-agent@example.com' });
    expect(both.status).toBe(200);
    expect(both.body).toMatchObject({ role: 'relais', email: 'nouvel-agent@example.com' });

    const other = await registerUser();
    const dup = await request(app)
      .patch(`/api/admin/users/${other.userId}`)
      .set(bearer(admin.token))
      .send({ email: 'nouvel-agent@example.com' });
    expect(dup.status).toBe(422);
    expect(dup.body.errors).toHaveProperty('email');
  });
});
