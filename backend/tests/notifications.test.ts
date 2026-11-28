import request from 'supertest';

import { Notification } from '../src/models/Notification';
import { User } from '../src/models/User';
import { seedContent } from '../src/scripts/seed';
import { generateReminderNotifications } from '../src/services/notification.service';
import { deleteUserAndData } from '../src/services/userData.service';
import {
  app,
  assignToRelais,
  bearer,
  isoDaysAgo,
  loginAdmin,
  registerRelais,
  registerUser,
  useTestDatabase,
} from './helpers';

useTestDatabase();

beforeEach(async () => {
  await seedContent();
});

describe('Notifications de rappel (tâche planifiée)', () => {
  it('vaccins en retard groupés par enfant, CPN en retard, et jamais en double', async () => {
    const { token, userId } = await registerUser();
    const auth = bearer(token);
    await request(app)
      .put('/api/grossesse')
      .set(auth)
      .send({ ddr: isoDaysAgo(210) });
    await request(app)
      .post('/api/enfants')
      .set(auth)
      .send({ prenom: 'Awa', dateNaissance: isoDaysAgo(120) });

    const first = await generateReminderNotifications();
    expect(first.creees).toBeGreaterThan(0);
    const rows = await Notification.find({ user: userId });
    const vaccins = rows.filter((n) => n.titre === 'Vaccins en retard');
    expect(vaccins).toHaveLength(1);
    expect(vaccins[0]?.corps).toMatch(/vaccins en retard pour Awa/);
    expect(vaccins[0]?.lien?.ecran).toBe('enfant');
    expect(rows.some((n) => n.titre === 'Rendez-vous en retard' && n.lien?.ecran === 'cpn')).toBe(true);

    const second = await generateReminderNotifications();
    expect(second.creees).toBe(0);
    expect(await Notification.countDocuments({ user: userId })).toBe(rows.length);
  });

  it('respecte la préférence « notifications désactivées »', async () => {
    const { token, userId } = await registerUser();
    await request(app).patch('/api/auth/me').set(bearer(token)).send({ notificationsActives: false });
    await request(app)
      .put('/api/grossesse')
      .set(bearer(token))
      .send({ ddr: isoDaysAgo(210) });
    await generateReminderNotifications();
    expect(await Notification.countDocuments({ user: userId })).toBe(0);
    expect((await User.findById(userId))?.notificationsActives).toBe(false);
  });

  it('veille des vaccins : une notification groupée « Vaccins prévus demain »', async () => {
    const { token, userId } = await registerUser();
    // Né il y a 41 jours : Penta 1 (6 semaines = 42 jours) est prévu demain.
    await request(app)
      .post('/api/enfants')
      .set(bearer(token))
      .send({ prenom: 'Issa', dateNaissance: isoDaysAgo(41) });
    await generateReminderNotifications();
    const titles = (await Notification.find({ user: userId })).map((n) => n.titre);
    // Les vaccins de naissance, eux, sont en retard (notification séparée).
    expect(titles.sort()).toEqual(['Vaccins en retard', 'Vaccins prévus demain']);
    const notif = await Notification.findOne({ user: userId, titre: 'Vaccins prévus demain' });
    expect(notif?.corps).toMatch(/^Issa : Pentavalent Dose 1, /);
  });
});

describe('API /notifications', () => {
  it('liste, compteur de non lues, synchronisation et lecture', async () => {
    const { token, userId } = await registerUser();
    const auth = bearer(token);
    await Notification.create([
      { user: userId, type: 'message', titre: 'A', corps: 'a', date: new Date(Date.now() - 60_000) },
      { user: userId, type: 'message', titre: 'B', corps: 'b' },
    ]);
    const other = await registerUser();
    await Notification.create({ user: other.userId, type: 'message', titre: 'Autre', corps: 'x' });

    const res = await request(app).get('/api/notifications').set(auth);
    expect(res.body.nonLues).toBe(2);
    expect(res.body.items.map((n: { titre: string }) => n.titre)).toEqual(['B', 'A']);
    expect(res.body.items[0]).not.toHaveProperty('user');

    const since = await request(app)
      .get('/api/notifications')
      .query({ depuis: new Date(Date.now() - 30_000).toISOString() })
      .set(auth);
    expect(since.body.items.map((n: { titre: string }) => n.titre)).toEqual(['B']);

    const one = await request(app)
      .post('/api/notifications/lues')
      .set(auth)
      .send({ ids: [res.body.items[0].id] });
    expect(one.body.marquees).toBe(1);
    await request(app).post('/api/notifications/lues').set(auth).send({});
    expect((await request(app).get('/api/notifications').set(auth)).body.nonLues).toBe(0);
    // Les notifications d'une autre utilisatrice ne sont pas touchées.
    expect(await Notification.countDocuments({ user: other.userId, lu: false })).toBe(1);
  });

  it('exige un compte', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
  });

  it('supprimées avec le compte', async () => {
    const { userId } = await registerUser();
    await Notification.create({ user: userId, type: 'message', titre: 'A', corps: 'a' });
    await deleteUserAndData(userId);
    expect(await Notification.countDocuments({ user: userId })).toBe(0);
  });
});

describe('Événements et messages', () => {
  it('la femme est prévenue quand son agent prend en charge puis traite son alerte', async () => {
    const agent = await registerRelais();
    const awa = await registerUser();
    await assignToRelais(awa.userId, agent.userId, true);
    const alert = await request(app)
      .post('/api/alertes')
      .set(bearer(awa.token))
      .send({ signe: 'Forte fièvre' });

    await request(app)
      .patch(`/api/relais/alertes/${alert.body.id}`)
      .set(bearer(agent.token))
      .send({ statut: 'en_cours' });
    await request(app)
      .patch(`/api/relais/alertes/${alert.body.id}`)
      .set(bearer(agent.token))
      .send({ statut: 'traitee' });

    const titles = (await Notification.find({ user: awa.userId }).sort({ date: 1 })).map((n) => n.titre);
    expect(titles).toEqual(['Votre alerte est prise en charge', 'Votre alerte a été traitée']);
  });

  it('message de l’équipe à toutes les bénéficiaires ou à celles d’un agent', async () => {
    const admin = await loginAdmin();
    const agent = await registerRelais();
    const awa = await registerUser({ name: 'Awa' });
    const binta = await registerUser({ name: 'Binta' });
    await assignToRelais(awa.userId, agent.userId, false);

    const all = await request(app)
      .post('/api/admin/messages')
      .set(bearer(admin.token))
      .send({ titre: 'Campagne de vaccination', corps: 'Samedi au CSI.' });
    expect(all.status).toBe(201);
    expect(all.body.destinataires).toBe(2);

    const mine = await request(app)
      .post('/api/admin/messages')
      .set(bearer(admin.token))
      .send({ titre: 'Réunion', corps: 'Mardi.', relais: agent.userId });
    expect(mine.body.destinataires).toBe(1);
    expect(await Notification.countDocuments({ user: binta.userId })).toBe(1);

    const history = await request(app).get('/api/admin/messages').set(bearer(admin.token));
    expect(
      history.body.map((m: { titre: string; destinataires: number }) => [m.titre, m.destinataires]),
    ).toEqual([
      ['Réunion', 1],
      ['Campagne de vaccination', 2],
    ]);
  });
});
