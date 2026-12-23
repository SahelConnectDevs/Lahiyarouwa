import request from 'supertest';

import { DHIS2_CONFIG } from '../src/config/dhis2';
import { AuditLog } from '../src/models/AuditLog';
import { monthBounds } from '../src/services/dhis2.service';
import { app, bearer, loginAdmin, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

const initialDataSet = DHIS2_CONFIG.dataSet;
const initialElement = DHIS2_CONFIG.elements['beneficiaires.nouvelles']!.dataElement;

afterEach(() => {
  DHIS2_CONFIG.dataSet = initialDataSet;
  DHIS2_CONFIG.elements['beneficiaires.nouvelles']!.dataElement = initialElement;
});

const currentMonth = () =>
  new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Niamey' }).format(new Date()).slice(0, 7);

async function setup() {
  const admin = await loginAdmin();
  const auth = bearer(admin.token);
  const create = async (nom: string, type: string, parent?: string, codeDhis2?: string) => {
    const res = await request(app).post('/api/admin/zones').set(auth).send({ nom, type, parent, codeDhis2 });
    expect(res.status).toBe(201);
    return res.body as { id: string; codeDhis2: string | null };
  };
  const niamey = await create('Niamey', 'region', undefined, 'NE_NIA');
  const cv = await create('Commune V', 'commune', niamey.id, 'NE_NIA_CV');
  const lazaret = await create('Lazaret', 'quartier', cv.id);
  const tillaberi = await create('Tillabéri', 'region');
  return { auth, niamey, cv, lazaret, tillaberi };
}

async function placeUser(auth: Record<string, string>, zone: string) {
  const user = await registerUser();
  const res = await request(app).patch(`/api/admin/users/${user.userId}`).set(auth).send({ zone });
  expect(res.status).toBe(200);
}

describe('Zones : code DHIS2', () => {
  it('enregistre, refuse les doublons et les codes invalides, efface avec null', async () => {
    const { auth, niamey, cv } = await setup();
    expect(niamey.codeDhis2).toBe('NE_NIA');

    const dup = await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ codeDhis2: 'NE_NIA' });
    expect(dup.status).toBe(422);
    expect(dup.body.errors.codeDhis2).toMatch(/déjà utilisé/);

    const bad = await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ codeDhis2: 'a b<c>' });
    expect(bad.status).toBe(422);
    expect(bad.body.errors.codeDhis2).toBeDefined();

    const cleared = await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ codeDhis2: null });
    expect(cleared.status).toBe(200);
    const list = await request(app).get('/api/admin/zones').set(auth);
    const byName = Object.fromEntries(
      list.body.map((z: { nom: string; codeDhis2: string | null }) => [z.nom, z.codeDhis2]),
    );
    expect(byName).toMatchObject({ Niamey: 'NE_NIA', 'Commune V': null, Lazaret: null });

    // Une fois libéré, le code peut être repris par une autre zone.
    const reuse = await request(app).patch(`/api/admin/zones/${cv.id}`).set(auth).send({ codeDhis2: '' });
    expect(reuse.status).toBe(200);
  });
});

describe('Export DHIS2 (ADX)', () => {
  it('sans correspondance du Ministère : configuration incomplète et export refusé (503)', async () => {
    const { auth } = await setup();
    const state = await request(app).get('/api/admin/dhis2/configuration').set(auth);
    expect(state.status).toBe(200);
    expect(state.body.pret).toBe(false);
    expect(state.body.zonesAvecCode).toBe(2);
    expect(state.body.manque.join(' ')).toMatch(/data set/);
    expect(state.body.elements.length).toBeGreaterThan(10);

    const res = await request(app).get(`/api/admin/exports/dhis2.adx?mois=${currentMonth()}`).set(auth);
    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/pas encore configuré/);
  });

  it('produit un document ADX : une valeur par zone codée, sans double compte', async () => {
    const { auth, niamey, lazaret, tillaberi } = await setup();
    DHIS2_CONFIG.dataSet = 'DS_SMNI';
    DHIS2_CONFIG.elements['beneficiaires.nouvelles']!.dataElement = 'DE_NOUV';

    await placeUser(auth, lazaret.id); // → Commune V (zone codée la plus précise)
    await placeUser(auth, lazaret.id);
    await placeUser(auth, niamey.id); // → Niamey seule
    await placeUser(auth, tillaberi.id); // pas de code : non exportée

    const mois = currentMonth();
    const res = await request(app).get(`/api/admin/exports/dhis2.adx?mois=${mois}`).set(auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/adx\+xml/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['content-disposition']).toContain(`dhis2_${mois}.adx.xml`);

    const xml = res.text;
    expect(xml).toContain('<adx xmlns="urn:ihe:qrph:adx:2015"');
    const groups = [
      ...xml.matchAll(/<group orgUnit="([^"]+)" period="([^"]+)" dataSet="DS_SMNI">\s*([\s\S]*?)<\/group>/g),
    ];
    const values = Object.fromEntries(
      groups.map((g) => [g[1], /dataElement="DE_NOUV" value="(\d+)"/.exec(g[3]!)?.[1]]),
    );
    expect(values).toEqual({ NE_NIA: '1', NE_NIA_CV: '2' });
    expect(groups.every((g) => g[2] === `${mois}-01/P1M`)).toBe(true);
    // Les indicateurs sans data element ne sont pas envoyés ; aucune donnée nominative.
    expect(xml.match(/<dataValue /g)).toHaveLength(2);
    expect(xml).not.toMatch(/Awa|\+227/);

    expect(await AuditLog.countDocuments({ action: 'export.dhis2' })).toBe(1);
  });

  it('valide le mois et réserve l’export aux admins', async () => {
    const { auth } = await setup();
    for (const mois of ['2026-13', '26-01', '']) {
      const res = await request(app).get(`/api/admin/exports/dhis2.adx?mois=${mois}`).set(auth);
      expect(res.status).toBe(422);
    }
    const future = await request(app).get('/api/admin/exports/dhis2.adx?mois=2999-01').set(auth);
    expect(future.status).toBe(422);
    expect(future.body.errors.mois).toMatch(/pas encore commencé/);

    const user = await registerUser();
    const res = await request(app)
      .get(`/api/admin/exports/dhis2.adx?mois=${currentMonth()}`)
      .set(bearer(user.token));
    expect(res.status).toBe(403);
  });

  it('bornes du mois à l’heure du Niger', () => {
    expect(monthBounds('2026-12')).toEqual({
      du: new Date('2026-11-30T23:00:00.000Z'),
      au: new Date('2026-12-31T22:59:59.999Z'),
    });
    expect(monthBounds('2026-02').au.toISOString()).toBe('2026-02-28T22:59:59.999Z');
  });
});
