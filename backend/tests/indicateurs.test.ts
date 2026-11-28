import { Types } from 'mongoose';
import request from 'supertest';

import { Alert } from '../src/models/Alert';
import { User } from '../src/models/User';
import { Vaccine } from '../src/models/Vaccine';
import { seedContent } from '../src/scripts/seed';
import { toCsv } from '../src/utils/csv';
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

async function vaccineId(code: string): Promise<string> {
  const vaccine = await Vaccine.findOne({ code });
  return vaccine!.id as string;
}

/**
 * Awa (agent Moussa, consentante) : grossesse avec CPN 1 à 10 SA puis 3 autres
 * CPN, accouchée il y a 10 jours ; enfant de 15 mois avec Penta 3 et RR 1 ;
 * méthode PF commencée ; une alerte traitée en 2 h.
 * Binta (sans agent) : grossesse en cours sans CPN.
 */
async function dataset() {
  const agent = await registerRelais('Moussa');
  const awa = await registerUser({ name: 'Awa' });
  await assignToRelais(awa.userId, agent.userId, true);
  await User.updateOne({ _id: awa.userId }, { secteur: 'Niamey, commune V' });
  const auth = bearer(awa.token);

  await request(app)
    .put('/api/grossesse')
    .set(auth)
    .send({ ddr: isoDaysAgo(290) });
  for (const [numero, daysAgo] of [
    [1, 220],
    [2, 160],
    [3, 90],
    [4, 40],
  ] as const) {
    await request(app)
      .put(`/api/grossesse/cpn/${numero}`)
      .set(auth)
      .send({ effectuee: true, date: isoDaysAgo(daysAgo) });
  }
  await request(app)
    .post('/api/grossesse/terminer')
    .set(auth)
    .send({ dateAccouchement: isoDaysAgo(10) });

  const child = await request(app)
    .post('/api/enfants')
    .set(auth)
    .send({ prenom: 'Issa', dateNaissance: isoDaysAgo(456) });
  for (const code of ['penta-3', 'rr-1']) {
    await request(app)
      .post('/api/vaccinations')
      .set(auth)
      .send({ vaccin: await vaccineId(code), enfant: child.body.id, date: isoDaysAgo(30) });
  }
  await request(app)
    .post('/api/planification/ma-methode')
    .set(auth)
    .send({ methode: 'implant', dateDebut: isoDaysAgo(5) });

  const alert = await request(app).post('/api/alertes').set(auth).send({ signe: 'Forte fièvre' });
  const created = new Date(Date.now() - 3 * 3_600_000);
  // createdAt est immuable pour Mongoose : mise à jour directe dans la collection.
  await Alert.collection.updateOne(
    { _id: new Types.ObjectId(alert.body.id as string) },
    {
      $set: { createdAt: created, statut: 'traitee', traiteeLe: new Date(created.getTime() + 2 * 3_600_000) },
    },
  );

  const binta = await registerUser({ name: 'Binta' });
  await request(app)
    .put('/api/grossesse')
    .set(bearer(binta.token))
    .send({ ddr: isoDaysAgo(100) });

  return { agent, awa, binta };
}

describe('Indicateurs', () => {
  it('sont réservés aux admins', async () => {
    const { token } = await registerUser();
    expect((await request(app).get('/api/admin/indicateurs').set(bearer(token))).status).toBe(403);
  });

  it('calcule les indicateurs grossesse, vaccination, PF, alertes sur 12 mois', async () => {
    await dataset();
    const admin = await loginAdmin();
    const res = await request(app).get('/api/admin/indicateurs').set(bearer(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.beneficiaires).toMatchObject({ total: 2, nouvelles: 2, avecAgent: 1, consentantes: 1 });
    expect(res.body.grossesse).toMatchObject({
      suivies: 2,
      terminees: 1,
      avecCpn1: 1,
      tauxCpn1: 50,
      cpn1Precoce: 1,
      cpn4Plus: 1,
      tauxCpn4Plus: 100,
      visitesCpn: 4,
    });
    expect(res.body.vaccination).toMatchObject({
      enfants12a23Mois: 1,
      penta3: 1,
      tauxPenta3: 100,
      rr1: 1,
      completementVaccines: 0,
      dosesEnfants: 2,
    });
    expect(res.body.planification).toMatchObject({
      utilisatricesActives: 1,
      nouvellesUtilisatrices: 1,
      parMethode: { Implant: 1 },
    });
    expect(res.body.alertes).toMatchObject({ total: 1, tauxTraitees: 100, delaiMedianHeures: 2 });
    expect(res.body.parMois.length).toBeGreaterThanOrEqual(12);
    expect(res.body.parMois.reduce((s: number, m: { visitesCpn: number }) => s + m.visitesCpn, 0)).toBe(4);
  });

  it('se filtre par agent et par secteur', async () => {
    const { agent } = await dataset();
    const admin = await loginAdmin();

    const byAgent = await request(app)
      .get('/api/admin/indicateurs')
      .query({ relais: agent.userId })
      .set(bearer(admin.token));
    expect(byAgent.body.beneficiaires.total).toBe(1);
    expect(byAgent.body.grossesse.suivies).toBe(1);

    const bySecteur = await request(app)
      .get('/api/admin/indicateurs')
      .query({ secteur: 'commune v' })
      .set(bearer(admin.token));
    expect(bySecteur.body.beneficiaires.total).toBe(1);

    const nobody = await request(app)
      .get('/api/admin/indicateurs')
      .query({ secteur: 'Agadez' })
      .set(bearer(admin.token));
    expect(nobody.body.beneficiaires.total).toBe(0);
    expect(nobody.body.grossesse.tauxCpn1).toBeNull();
  });

  it('valide la période', async () => {
    const admin = await loginAdmin();
    const res = await request(app)
      .get('/api/admin/indicateurs')
      .query({ du: '2026-06-01', au: '2026-01-01' })
      .set(bearer(admin.token));
    expect(res.status).toBe(422);
    expect(res.body.errors.au).toBeDefined();
  });

  it('activité des agents', async () => {
    const { agent, awa } = await dataset();
    await request(app)
      .post(`/api/relais/beneficiaires/${awa.userId}/suivis`)
      .set(bearer(agent.token))
      .send({ type: 'visite' });
    const admin = await loginAdmin();
    const res = await request(app).get('/api/admin/indicateurs/agents').set(bearer(admin.token));
    expect(res.body).toEqual([
      expect.objectContaining({ name: 'Moussa', beneficiaires: 1, consentantes: 1, visites: 1 }),
    ]);
  });
});

describe('Exports CSV', () => {
  it('indicateurs : CSV Excel (BOM, « ; »), en pièce jointe, non mis en cache', async () => {
    await dataset();
    const admin = await loginAdmin();
    const res = await request(app)
      .get('/api/admin/exports/indicateurs.csv')
      .query({ du: '2026-01-01', au: '2026-12-31' })
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="indicateurs_2026-01-01_2026-12-31.csv"',
    );
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text.charCodeAt(0)).toBe(0xfeff);
    expect(res.text).toContain('Domaine;Indicateur;Valeur');
    expect(res.text).toContain('Grossesse;Taux CPN 1;');
  });

  it('bénéficiaires : identité et rattachement, aucune donnée de santé', async () => {
    await dataset();
    const admin = await loginAdmin();
    const res = await request(app).get('/api/admin/exports/beneficiaires.csv').set(bearer(admin.token));
    const lines = res.text.trim().split('\r\n');
    expect(lines[0]).toContain('Nom;Téléphone (+227);Secteur;Agent;Partage du suivi');
    expect(lines).toHaveLength(3);
    expect(res.text).toContain('Awa;');
    expect(res.text).toContain('Moussa');
    expect(res.text).not.toMatch(/grossesse|CPN|Implant|fièvre/i);
  });

  it('agents et série mensuelle', async () => {
    await dataset();
    const admin = await loginAdmin();
    const agents = await request(app).get('/api/admin/exports/agents.csv').set(bearer(admin.token));
    expect(agents.text).toContain('Moussa;');
    const monthly = await request(app)
      .get('/api/admin/exports/indicateurs-mensuels.csv')
      .set(bearer(admin.token));
    expect(monthly.text.split('\r\n')[0]).toContain('Mois;Nouvelles bénéficiaires;Visites CPN');
  });

  it('neutralise les formules Excel et échappe les séparateurs', () => {
    const csv = toCsv(['a', 'b', 'c'], [['=HYPERLINK("x")', 'un;deux', -3.5]]);
    expect(csv.split('\r\n')[1]).toBe('"\'=HYPERLINK(""x"")";"un;deux";-3,5');
  });
});
