import request from 'supertest';

import { AuditLog } from '../src/models/AuditLog';
import { Notification } from '../src/models/Notification';
import { Pregnancy } from '../src/models/Pregnancy';
import { User } from '../src/models/User';
import { processInactiveAccounts } from '../src/services/inactivity.service';
import { testOutbox } from '../src/services/mail.service';
import { app, bearer, registerRelais, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

const DAY = 86_400_000;

describe('Consentement au traitement des données de santé', () => {
  it("refuse l'inscription sans accord explicite et l'enregistre quand il est donné", async () => {
    const refused = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Awa', phone: '90000101', password: 'secret1' });
    expect(refused.status).toBe(422);
    expect(refused.body.errors).toHaveProperty('consentement');

    const notTrue = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Awa', phone: '90000101', password: 'secret1', consentement: 'true' });
    expect(notTrue.status).toBe(422);

    const ok = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Awa', phone: '90000101', password: 'secret1', consentement: true });
    expect(ok.status).toBe(201);
    expect(ok.body.user.consentementRequis).toBe(false);
    const user = await User.findById(ok.body.user.id);
    expect(user?.consentements).toEqual([
      expect.objectContaining({ type: 'inscription', mode: 'application', date: expect.any(Date) }),
    ]);
  });

  it("demande l'accord aux comptes qui n'en ont pas, une seule fois", async () => {
    const { token, userId } = await registerUser();
    await User.updateOne({ _id: userId }, { $set: { consentements: [] } });

    const me = await request(app).get('/api/auth/me').set(bearer(token));
    expect(me.body.consentementRequis).toBe(true);

    const refused = await request(app).post('/api/auth/me/consentement').set(bearer(token)).send({});
    expect(refused.status).toBe(422);

    for (let i = 0; i < 2; i += 1) {
      const given = await request(app)
        .post('/api/auth/me/consentement')
        .set(bearer(token))
        .send({ consentement: true });
      expect(given.status).toBe(200);
      expect(given.body.consentementRequis).toBe(false);
    }
    const user = await User.findById(userId);
    expect(user?.consentements.filter((c) => c.type === 'inscription')).toHaveLength(1);
  });

  it('ne le demande pas aux agents ni aux admins', async () => {
    const relais = await registerRelais('Agent');
    await User.updateOne({ _id: relais.userId }, { $set: { consentements: [] } });
    const me = await request(app).get('/api/auth/me').set(bearer(relais.token));
    expect(me.body.consentementRequis).toBe(false);
  });
});

describe('Comptes inactifs depuis 3 ans', () => {
  const now = new Date('2030-06-15T08:00:00Z');
  const old = new Date('2027-05-01T08:00:00Z');

  async function inactiveUser(overrides: Record<string, unknown> = {}) {
    const account = await registerUser();
    await User.updateOne({ _id: account.userId }, { $set: { lastLoginAt: old, ...overrides } });
    return account;
  }

  it('prévient la bénéficiaire et son agent, puis supprime le compte 30 jours après', async () => {
    const relais = await registerRelais('Agent');
    const awa = await inactiveUser({ relais: relais.userId, email: 'awa@example.org' });
    const recent = await registerUser();
    await User.updateOne({ _id: recent.userId }, { $set: { lastLoginAt: new Date('2029-01-01') } });
    await Pregnancy.create({ user: awa.userId, ddr: new Date('2027-01-01') });
    testOutbox.length = 0;

    expect(await processInactiveAccounts(now)).toEqual({ avertis: 1, supprimes: 0 });
    expect((await User.findById(awa.userId))?.inactiviteAvertieLe).toEqual(now);
    expect(await Notification.countDocuments({ user: awa.userId, type: 'message' })).toBe(1);
    expect(await Notification.countDocuments({ user: relais.userId, type: 'message' })).toBe(1);
    expect(testOutbox.map((m) => m.to)).toEqual(['awa@example.org']);
    expect(testOutbox[0]?.text).toContain('supprimés après le');

    // Relancé le même jour ou 29 jours après : rien de plus.
    expect(await processInactiveAccounts(now)).toEqual({ avertis: 0, supprimes: 0 });
    expect(await processInactiveAccounts(new Date(now.getTime() + 29 * DAY))).toEqual({
      avertis: 0,
      supprimes: 0,
    });

    expect(await processInactiveAccounts(new Date(now.getTime() + 30 * DAY))).toEqual({
      avertis: 0,
      supprimes: 1,
    });
    expect(await User.exists({ _id: awa.userId })).toBeNull();
    expect(await Pregnancy.countDocuments({ user: awa.userId })).toBe(0);
    expect(await User.exists({ _id: recent.userId })).not.toBeNull();
    expect(await User.exists({ _id: relais.userId })).not.toBeNull();
    expect(
      await AuditLog.countDocuments({ action: 'compte.suppression_inactivite', 'cible.id': awa.userId }),
    ).toBe(1);
  });

  it("une connexion après l'avertissement garde le compte", async () => {
    const awa = await inactiveUser();
    await processInactiveAccounts(now);

    const login = await request(app).post('/api/auth/login').send({ phone: awa.phone, password: 'secret1' });
    expect(login.status).toBe(200);
    expect((await User.findById(awa.userId))?.inactiviteAvertieLe).toBeUndefined();

    // La connexion a remis lastLoginAt à aujourd'hui : plus inactive, rien n'est supprimé.
    expect(await processInactiveAccounts(new Date(Date.now() + 30 * DAY))).toEqual({
      avertis: 0,
      supprimes: 0,
    });
    expect(await User.exists({ _id: awa.userId })).not.toBeNull();
  });

  it('compte la création quand elle ne s’est jamais connectée, et ignore agents et admins', async () => {
    const neverLogged = await registerUser();
    await User.collection.updateOne(
      { _id: (await User.findById(neverLogged.userId))!._id },
      { $unset: { lastLoginAt: '' }, $set: { createdAt: old } },
    );
    const relais = await registerRelais('Agent');
    await User.updateOne({ _id: relais.userId }, { $set: { lastLoginAt: old } });

    expect(await processInactiveAccounts(now)).toEqual({ avertis: 1, supprimes: 0 });
    expect((await User.findById(relais.userId))?.inactiviteAvertieLe).toBeUndefined();
  });
});
