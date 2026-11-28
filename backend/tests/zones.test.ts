import request from 'supertest';

import { User } from '../src/models/User';
import { seedContent } from '../src/scripts/seed';
import { app, bearer, loginAdmin, registerRelais, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

beforeEach(async () => {
  await seedContent();
});

async function setup() {
  const admin = await loginAdmin();
  const auth = bearer(admin.token);
  const create = async (nom: string, type: string, parent?: string) => {
    const res = await request(app).post('/api/admin/zones').set(auth).send({ nom, type, parent });
    expect(res.status).toBe(201);
    return res.body as { id: string; chemin: string };
  };
  const niamey = await create('Niamey', 'region');
  const cv = await create('Commune V', 'commune', niamey.id);
  const lazaret = await create('Lazaret', 'quartier', cv.id);
  const tillaberi = await create('Tillabéri', 'region');
  return { admin, auth, niamey, cv, lazaret, tillaberi };
}

describe('Zones', () => {
  it('arbre avec chemins, doublons refusés entre zones sœurs', async () => {
    const { auth, niamey, lazaret } = await setup();
    expect(lazaret.chemin).toBe('Niamey › Commune V › Lazaret');

    const dup = await request(app)
      .post('/api/admin/zones')
      .set(auth)
      .send({ nom: 'commune v', type: 'commune', parent: niamey.id });
    expect(dup.status).toBe(422);
    expect(dup.body.errors.nom).toMatch(/existe déjà/);

    const list = await request(app).get('/api/admin/zones').set(auth);
    expect(list.body.map((z: { chemin: string; niveau: number }) => [z.chemin, z.niveau])).toEqual([
      ['Niamey', 0],
      ['Niamey › Commune V', 1],
      ['Niamey › Commune V › Lazaret', 2],
      ['Tillabéri', 0],
    ]);
  });

  it('rattache un compte : secteur = chemin, recalculé quand la zone est renommée', async () => {
    const { auth, cv, lazaret } = await setup();
    const awa = await registerUser();
    await request(app).patch(`/api/admin/users/${awa.userId}`).set(auth).send({ zone: lazaret.id });
    expect((await User.findById(awa.userId))?.secteur).toBe('Niamey › Commune V › Lazaret');

    await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ nom: 'Commune 5' });
    expect((await User.findById(awa.userId))?.secteur).toBe('Niamey › Commune 5 › Lazaret');

    // Texte libre : la zone est retirée.
    await request(app).patch(`/api/admin/users/${awa.userId}`).set(auth).send({ secteur: 'Hors liste' });
    const user = await User.findById(awa.userId);
    expect(user?.zone).toBeUndefined();
    expect(user?.secteur).toBe('Hors liste');
  });

  it('empêche les cycles et la suppression d’une zone utilisée', async () => {
    const { auth, niamey, lazaret, tillaberi } = await setup();
    const cycle = await request(app)
      .patch(`/api/admin/zones/${niamey.id}`)
      .set(auth)
      .send({ parent: lazaret.id });
    expect(cycle.status).toBe(422);

    expect((await request(app).delete(`/api/admin/zones/${niamey.id}`).set(auth)).status).toBe(409);
    const awa = await registerUser();
    await request(app).patch(`/api/admin/users/${awa.userId}`).set(auth).send({ zone: tillaberi.id });
    const used = await request(app).delete(`/api/admin/zones/${tillaberi.id}`).set(auth);
    expect(used.status).toBe(409);
    expect(used.body.message).toMatch(/1 compte est rattaché/);
  });

  it('une zone désactivée (ou sous une zone désactivée) n’est plus proposée', async () => {
    const { auth, cv, lazaret } = await setup();
    await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ actif: false });
    const awa = await registerUser();
    const res = await request(app)
      .patch(`/api/admin/users/${awa.userId}`)
      .set(auth)
      .send({ zone: lazaret.id });
    expect(res.status).toBe(422);

    const agent = await registerRelais();
    const zones = await request(app).get('/api/relais/zones').set(bearer(agent.token));
    expect(zones.body.map((z: { nom: string }) => z.nom)).toEqual(['Niamey', 'Tillabéri']);
  });

  it('l’agent rattache une femme inscrite à une zone', async () => {
    const { lazaret } = await setup();
    const agent = await registerRelais();
    await request(app).post('/api/relais/beneficiaires').set(bearer(agent.token)).send({
      name: 'Hawa',
      phone: '93112233',
      accordInscription: true,
      modeConsentement: 'oral',
      partageRelais: false,
      zone: lazaret.id,
    });
    const user = await User.findOne({ phone: '+22793112233' });
    expect(user?.zone?.toString()).toBe(lazaret.id);
    expect(user?.secteur).toBe('Niamey › Commune V › Lazaret');
  });

  it('les indicateurs se filtrent par zone, sous-zones comprises', async () => {
    const { auth, niamey, lazaret, tillaberi } = await setup();
    for (const [phone, zone] of [
      ['93000001', lazaret.id],
      ['93000002', lazaret.id],
      ['93000003', tillaberi.id],
    ] as const) {
      const u = await registerUser({ phone });
      await request(app).patch(`/api/admin/users/${u.userId}`).set(auth).send({ zone });
    }
    const res = await request(app).get('/api/admin/indicateurs').query({ zone: niamey.id }).set(auth);
    expect(res.body.beneficiaires.total).toBe(2);
    expect(res.body.filtre.zone).toBe(niamey.id);
  });
});
