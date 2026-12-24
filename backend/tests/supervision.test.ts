import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import request from 'supertest';

import { AuditLog } from '../src/models/AuditLog';
import { User } from '../src/models/User';
import { seedContent } from '../src/scripts/seed';
import {
  app,
  assignToRelais,
  bearer,
  createAdmin,
  loginAdmin,
  registerRelais,
  registerUser,
  useTestDatabase,
} from './helpers';

useTestDatabase();

beforeEach(async () => {
  await seedContent();
});

/** Le journal est écrit après l'envoi de la réponse : on attend qu'il apparaisse. */
async function waitForLog(action: string, count = 1) {
  for (let i = 0; i < 50; i += 1) {
    const rows = await AuditLog.find({ action }).lean();
    if (rows.length >= count) return rows;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Aucune entrée « ${action} » dans le journal`);
}

describe('Journal d’audit', () => {
  it('journalise une modification de compte avec les champs, sans les valeurs libres', async () => {
    const admin = await loginAdmin();
    const agent = await registerRelais();
    const awa = await registerUser({ name: 'Awa' });
    await request(app)
      .patch(`/api/admin/users/${awa.userId}`)
      .set(bearer(admin.token))
      .send({ relais: agent.userId, secteur: 'Niamey, commune V' });

    const [row] = await waitForLog('user.update');
    expect(row?.acteur?.toString()).toBe(admin.userId);
    expect(row?.cible).toEqual({ type: 'user', id: awa.userId });
    expect(row?.details).toEqual({ champs: ['relais', 'secteur'], valeurs: { relais: agent.userId } });
  });

  it('une action refusée n’est pas journalisée', async () => {
    const admin = await loginAdmin();
    const res = await request(app)
      .patch(`/api/admin/users/${admin.userId}`)
      .set(bearer(admin.token))
      .send({ isActive: false });
    expect(res.status).toBeGreaterThanOrEqual(400);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(await AuditLog.countDocuments({ action: 'user.update' })).toBe(0);
  });

  it('connexions admin réussies et échouées ; rien pour une bénéficiaire', async () => {
    const email = await createAdmin();
    await request(app).post('/api/auth/login').send({ email, password: 'mauvais' });
    await waitForLog('auth.login.failed');
    await loginAdmin();
    await waitForLog('auth.login');

    const awa = await registerUser({ phone: '93000009' });
    await request(app).post('/api/auth/login').send({ phone: '93000009', password: 'mauvais' });
    const failed = await AuditLog.find({ action: 'auth.login.failed' });
    expect(failed.map((r) => r.acteur?.toString())).not.toContain(awa.userId);
  });

  it('consultation d’une fiche par l’agent et suivi noté : la note n’est pas copiée', async () => {
    const agent = await registerRelais();
    const awa = await registerUser();
    await assignToRelais(awa.userId, agent.userId, true);
    await request(app).get(`/api/relais/beneficiaires/${awa.userId}`).set(bearer(agent.token));
    await request(app)
      .post(`/api/relais/beneficiaires/${awa.userId}/suivis`)
      .set(bearer(agent.token))
      .send({ type: 'visite', note: 'Saignements, orientée au CSI' });

    const [view] = await waitForLog('beneficiaire.consultation');
    expect(view?.cible).toEqual({ type: 'user', id: awa.userId });
    const [suivi] = await waitForLog('suivi.create');
    expect(JSON.stringify(suivi?.details)).not.toMatch(/Saignements/);
    expect(suivi?.details).toEqual({ champs: ['type', 'note'], valeurs: { type: 'visite' } });
  });

  it('exports nominatifs journalisés, consultables et filtrables par l’admin', async () => {
    const admin = await loginAdmin();
    await request(app)
      .get('/api/admin/exports/beneficiaires.csv')
      .query({ secteur: 'Tillabéri' })
      .set(bearer(admin.token));
    await waitForLog('export.beneficiaires');

    const res = await request(app)
      .get('/api/admin/journal')
      .query({ action: 'export' })
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([
      expect.objectContaining({
        action: 'export.beneficiaires',
        acteur: expect.objectContaining({ id: admin.userId, name: 'Admin', role: 'admin' }),
        details: { filtres: { secteur: 'Tillabéri' } },
      }),
    ]);
  });

  it('le journal affiche le nom du compte visé et est réservé aux admins', async () => {
    const admin = await loginAdmin();
    const awa = await registerUser({ name: 'Awa Moussa' });
    await request(app).get(`/api/admin/users/${awa.userId}`).set(bearer(admin.token));
    await waitForLog('user.view');
    const res = await request(app)
      .get('/api/admin/journal')
      .query({ cible: awa.userId })
      .set(bearer(admin.token));
    expect(res.body.items[0].cible).toEqual({ type: 'user', id: awa.userId, label: 'Awa Moussa' });

    expect((await request(app).get('/api/admin/journal').set(bearer(awa.token))).status).toBe(403);
  });

  it('les entrées survivent à la suppression du compte (traçabilité)', async () => {
    const admin = await loginAdmin();
    const awa = await registerUser();
    await request(app).delete(`/api/admin/users/${awa.userId}`).set(bearer(admin.token));
    await waitForLog('user.delete');
    expect(await User.exists({ _id: awa.userId })).toBeNull();
  });
});

describe('État du système', () => {
  const previous = process.env.BACKUP_DIR;
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), 'lahiya-backups-'));
  });
  afterEach(async () => {
    if (previous === undefined) delete process.env.BACKUP_DIR;
    else process.env.BACKUP_DIR = previous;
    await rm(dir, { recursive: true, force: true });
  });

  it('base en ligne, dernière sauvegarde, mail, événements des dernières 24 h', async () => {
    process.env.BACKUP_DIR = dir;
    await writeFile(path.join(dir, 'lahiyarouwa-2026-01-01T02-30-00.ejson.gz'), 'x'.repeat(100));
    await writeFile(path.join(dir, 'lahiyarouwa-2026-01-02T02-30-00.ejson.gz'), 'x'.repeat(250));
    const admin = await loginAdmin();

    const res = await request(app).get('/api/admin/systeme').set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.base).toMatchObject({ etat: 'en ligne' });
    expect(res.body.base.latenceMs).toBeGreaterThanOrEqual(0);
    expect(res.body.sauvegardes).toMatchObject({
      configure: true,
      nombre: 2,
      derniere: expect.objectContaining({
        fichier: 'lahiyarouwa-2026-01-02T02-30-00.ejson.gz',
        tailleOctets: 250,
      }),
      enRetard: false,
    });
    expect(res.body.mail).toEqual({ configure: false });
    expect(res.body.dernieres24h).toEqual({ echecsConnexion: 0, exports: 0 });
  });

  it('copie hors site : non configurée, puis dernier envoi lu dans hors-site.json', async () => {
    process.env.BACKUP_DIR = dir;
    const admin = await loginAdmin();
    let res = await request(app).get('/api/admin/systeme').set(bearer(admin.token));
    expect(res.body.sauvegardes.horsSite).toEqual({
      configure: false,
      dernierEnvoi: null,
      dernierEchec: null,
      enRetard: false,
    });

    const saved = { ...process.env };
    Object.assign(process.env, {
      BACKUP_S3_BUCKET: 'sauvegardes',
      BACKUP_S3_ENDPOINT: 'https://s3.example.test',
      BACKUP_S3_ACCESS_KEY_ID: 'id',
      BACKUP_S3_SECRET_ACCESS_KEY: 'secret-de-test',
      BACKUP_PUBLIC_KEY_FILE: '/inexistant.pem',
    });
    try {
      await writeFile(
        path.join(dir, 'hors-site.json'),
        JSON.stringify({
          dernierEnvoi: { date: new Date().toISOString(), objet: 'a.enc', octets: 42, cle: 'abcd' },
        }),
      );
      res = await request(app).get('/api/admin/systeme').set(bearer(admin.token));
      expect(res.body.sauvegardes.horsSite).toMatchObject({
        configure: true,
        dernierEnvoi: { objet: 'a.enc', octets: 42 },
        enRetard: false,
      });
      expect(JSON.stringify(res.body)).not.toContain('secret-de-test');

      delete process.env.BACKUP_S3_ACCESS_KEY_ID;
      res = await request(app).get('/api/admin/systeme').set(bearer(admin.token));
      expect(res.body.sauvegardes.horsSite).toMatchObject({ configure: true, enRetard: true });
      expect(res.body.sauvegardes.horsSite.erreurConfiguration).toContain('BACKUP_S3_ACCESS_KEY_ID');
    } finally {
      for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
      Object.assign(process.env, saved);
    }
  });

  it('sans dossier de sauvegarde configuré', async () => {
    delete process.env.BACKUP_DIR;
    const admin = await loginAdmin();
    const res = await request(app).get('/api/admin/systeme').set(bearer(admin.token));
    expect(res.body.sauvegardes).toEqual({ configure: false });
  });
});
