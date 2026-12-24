import request from 'supertest';

import { User } from '../src/models/User';
import { seedContent } from '../src/scripts/seed';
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

const woman = (extra: Record<string, unknown> = {}) => ({
  name: 'Hawa Moussa',
  phone: '93 11 22 33',
  accordInscription: true,
  modeConsentement: 'oral',
  partageRelais: true,
  ...extra,
});

describe('Inscription d’une femme par son agent', () => {
  it('crée un compte rattaché à l’agent, avec mot de passe provisoire et consentements journalisés', async () => {
    const agent = await registerRelais('Moussa');
    const res = await request(app)
      .post('/api/relais/beneficiaires')
      .set(bearer(agent.token))
      .send(woman({ ddr: isoDaysAgo(70), referenceConsentement: 'F-0012' }));

    expect(res.status).toBe(201);
    expect(res.body.temporaryPassword).toMatch(/^\d{8}$/);
    expect(res.body.beneficiaire).toMatchObject({
      name: 'Hawa Moussa',
      phone: '+22793112233',
      partageRelais: true,
    });
    expect(res.body.beneficiaire.suivi.grossesse.semaine).toBe(10);

    const user = await User.findOne({ phone: '+22793112233' });
    expect(user?.relais?.toString()).toBe(agent.userId);
    expect(user?.inscritPar?.toString()).toBe(agent.userId);
    expect(user?.mustChangePassword).toBe(true);
    expect(user?.consentements.map((c) => [c.type, c.mode, c.reference])).toEqual([
      ['inscription', 'oral', 'F-0012'],
      ['partage', 'oral', 'F-0012'],
    ]);
    expect(user?.consentements[0]?.recueilliPar?.toString()).toBe(agent.userId);

    // Elle se connecte avec le mot de passe provisoire, qu'elle doit changer.
    const login = await request(app)
      .post('/api/auth/login')
      .send({ phone: '93112233', password: res.body.temporaryPassword });
    expect(login.body.user.mustChangePassword).toBe(true);

    // Elle apparaît dans la liste de l'agent.
    const list = await request(app).get('/api/relais/beneficiaires').set(bearer(agent.token));
    expect(list.body.map((b: { name: string }) => b.name)).toEqual(['Hawa Moussa']);
  });

  it('exige l’accord d’inscription et le mode de consentement', async () => {
    const agent = await registerRelais();
    const res = await request(app)
      .post('/api/relais/beneficiaires')
      .set(bearer(agent.token))
      .send(woman({ accordInscription: false, modeConsentement: 'sms' }));
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.errors).sort()).toEqual(['accordInscription', 'modeConsentement']);
  });

  it('refuse une DDR sans accord de partage (l’agent ne verrait pas ce qu’il saisit)', async () => {
    const agent = await registerRelais();
    const res = await request(app)
      .post('/api/relais/beneficiaires')
      .set(bearer(agent.token))
      .send(woman({ partageRelais: false, ddr: isoDaysAgo(70) }));
    expect(res.status).toBe(422);
    expect(res.body.errors.ddr).toBeDefined();
    expect(await User.exists({ phone: '+22793112233' })).toBeNull();
  });

  it('refuse un numéro déjà inscrit sans révéler ni rattacher le compte', async () => {
    const agent = await registerRelais();
    await registerUser({ name: 'Déjà là', phone: '93112233' });
    const res = await request(app).post('/api/relais/beneficiaires').set(bearer(agent.token)).send(woman());
    expect(res.status).toBe(422);
    expect(res.body.errors.phone).toMatch(/déjà un compte/);
    const existing = await User.findOne({ phone: '+22793112233' });
    expect(existing?.relais).toBeUndefined();
    expect(existing?.name).toBe('Déjà là');
  });

  it('ignore les champs non prévus (pas de rôle admin, pas d’autre agent)', async () => {
    const agent = await registerRelais('Moussa');
    const other = await registerRelais('Ibrahim');
    await request(app)
      .post('/api/relais/beneficiaires')
      .set(bearer(agent.token))
      .send(woman({ role: 'admin', relais: other.userId }));
    const user = await User.findOne({ phone: '+22793112233' });
    expect(user?.role).toBe('user');
    expect(user?.relais?.toString()).toBe(agent.userId);
  });

  it('est réservée aux agents', async () => {
    const { token } = await registerUser();
    expect(
      (await request(app).post('/api/relais/beneficiaires').set(bearer(token)).send(woman())).status,
    ).toBe(403);
  });
});

describe('Consentement donné ou retiré dans l’app', () => {
  it('est journalisé', async () => {
    const aicha = await registerUser();
    await request(app).patch('/api/auth/me').set(bearer(aicha.token)).send({ partageRelais: true });
    await request(app).patch('/api/auth/me').set(bearer(aicha.token)).send({ partageRelais: true });
    await request(app).patch('/api/auth/me').set(bearer(aicha.token)).send({ partageRelais: false });
    const user = await User.findById(aicha.userId);
    expect(user?.consentements.map((c) => [c.type, c.mode])).toEqual([
      ['inscription', 'application'],
      ['partage', 'application'],
      ['retrait_partage', 'application'],
    ]);
  });
});

describe('Liste « à relancer »', () => {
  it('liste les rendez-vous en retard (avec consentement) et les alertes ouvertes, alerte d’abord', async () => {
    const agent = await registerRelais();
    // Awa : CPN en retard (grossesse de 30 semaines, aucune CPN faite), consentante.
    const awa = await registerUser({ name: 'Awa', phone: '93000001' });
    await assignToRelais(awa.userId, agent.userId, true);
    await request(app)
      .put('/api/grossesse')
      .set(bearer(awa.token))
      .send({ ddr: isoDaysAgo(210) });
    // Binta : une alerte ouverte, sans consentement.
    const binta = await registerUser({ name: 'Binta', phone: '93000002' });
    await assignToRelais(binta.userId, agent.userId, false);
    await request(app).post('/api/alertes').set(bearer(binta.token)).send({ signe: 'Forte fièvre' });
    // Kadi : retard mais pas de consentement → absente (son suivi est privé).
    const kadi = await registerUser({ name: 'Kadi', phone: '93000003' });
    await assignToRelais(kadi.userId, agent.userId, false);
    await request(app)
      .put('/api/grossesse')
      .set(bearer(kadi.token))
      .send({ ddr: isoDaysAgo(210) });
    // Fati : rien à relancer.
    const fati = await registerUser({ name: 'Fati', phone: '93000004' });
    await assignToRelais(fati.userId, agent.userId, true);

    const res = await request(app).get('/api/relais/a-relancer').set(bearer(agent.token));
    expect(res.status).toBe(200);
    expect(res.body.map((i: { beneficiaire: { name: string } }) => i.beneficiaire.name)).toEqual([
      'Binta',
      'Awa',
    ]);
    expect(res.body[0]).toMatchObject({ alertesOuvertes: 1, retards: [], dernierContact: null });
    expect(res.body[1].retards.length).toBeGreaterThan(0);
    expect(
      res.body[1].retards.every((r: { type: string; enRetard: boolean }) => r.type === 'cpn' && r.enRetard),
    ).toBe(true);
  });

  it('une bénéficiaire recontactée après son retard passe après les autres', async () => {
    const agent = await registerRelais();
    const ids: string[] = [];
    for (const [name, phone] of [
      ['Awa', '93000001'],
      ['Binta', '93000002'],
    ]) {
      const u = await registerUser({ name, phone });
      await assignToRelais(u.userId, agent.userId, true);
      await request(app)
        .put('/api/grossesse')
        .set(bearer(u.token))
        .send({ ddr: isoDaysAgo(210) });
      ids.push(u.userId);
    }
    await request(app)
      .post(`/api/relais/beneficiaires/${ids[0]}/suivis`)
      .set(bearer(agent.token))
      .send({ type: 'appel', note: 'RDV pris au CSI' });

    const res = await request(app).get('/api/relais/a-relancer').set(bearer(agent.token));
    expect(res.body.map((i: { beneficiaire: { name: string } }) => i.beneficiaire.name)).toEqual([
      'Binta',
      'Awa',
    ]);
    expect(res.body[1].dernierContact).not.toBeNull();
  });
});

describe('Fiche admin', () => {
  it('montre qui a inscrit la bénéficiaire et le journal de ses consentements', async () => {
    const agent = await registerRelais('Moussa');
    await request(app)
      .post('/api/relais/beneficiaires')
      .set(bearer(agent.token))
      .send(woman({ modeConsentement: 'ecrit', referenceConsentement: 'F-7' }));
    const user = await User.findOne({ phone: '+22793112233' });
    const admin = await loginAdmin();

    const res = await request(app).get(`/api/admin/users/${user?.id}`).set(bearer(admin.token));
    expect(res.body.inscritPar).toEqual({ id: agent.userId, name: 'Moussa' });
    expect(res.body.consentements).toEqual([
      expect.objectContaining({
        type: 'inscription',
        mode: 'ecrit',
        reference: 'F-7',
        recueilliPar: { id: agent.userId, name: 'Moussa' },
      }),
      expect.objectContaining({ type: 'partage', mode: 'ecrit' }),
    ]);
  });
});
