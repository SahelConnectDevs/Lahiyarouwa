import request from 'supertest';

import { seedContent } from '../src/scripts/seed';
import { VACCINE_CODES, splitVaccineCode, vaccineCodings } from '../src/services/fhir/terminology';
import { Zone } from '../src/models/Zone';
import { VACCINES } from '../src/scripts/seedData';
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

type Resource = { resourceType: string; id: string; [key: string]: unknown };
type Bundle = {
  resourceType: 'Bundle';
  type: string;
  total: number;
  entry: { fullUrl: string; resource: Resource }[];
};

const resources = (bundle: Bundle) => bundle.entry.map((e) => e.resource);
const ofType = (bundle: Bundle, type: string) => resources(bundle).filter((r) => r.resourceType === type);

/** Une bénéficiaire avec grossesse, CPN, enfant vacciné, méthode de PF et alerte. */
async function fullRecord() {
  const woman = await registerUser({ name: 'Aïcha' });
  const auth = bearer(woman.token);
  await request(app)
    .put('/api/grossesse')
    .set(auth)
    .send({ ddr: isoDaysAgo(20 * 7) })
    .expect(201);
  await request(app)
    .put('/api/grossesse/cpn/1')
    .set(auth)
    .send({ effectuee: true, date: isoDaysAgo(60) })
    .expect(200);
  const child = await request(app)
    .post('/api/enfants')
    .set(auth)
    .send({ prenom: 'Ali', dateNaissance: isoDaysAgo(120), sexe: 'M', poidsNaissanceGrammes: 3200 })
    .expect(201);
  const vaccins = await request(app).get('/api/vaccins?cible=enfant').set(auth);
  const penta2 = vaccins.body.find((v: { code: string }) => v.code === 'penta-2');
  await request(app)
    .post('/api/vaccinations')
    .set(auth)
    .send({ vaccin: penta2.id, enfant: child.body.id, date: isoDaysAgo(50), lieu: 'CSI Lazaret' })
    .expect(201);
  await request(app)
    .post('/api/planification/ma-methode')
    .set(auth)
    .send({ methode: 'injectable', dateDebut: isoDaysAgo(30) })
    .expect(201);
  await request(app)
    .post('/api/alertes')
    .set(auth)
    .send({ signe: 'Forte fièvre', details: 'Depuis hier' })
    .expect(201);
  return { ...woman, childId: child.body.id as string };
}

describe('FHIR : déclaration de capacités', () => {
  it('répond sans authentification, en application/fhir+json', async () => {
    const response = await request(app).get('/api/fhir/metadata');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/fhir\+json/);
    expect(response.body.resourceType).toBe('CapabilityStatement');
    expect(response.body.fhirVersion).toBe('4.0.1');
    const declared = response.body.rest[0].resource as { type: string; interaction?: unknown[] }[];
    expect(declared.map((r) => r.type)).toEqual(
      expect.arrayContaining(['Patient', 'Immunization', 'Observation', 'Location']),
    );
    // Le validateur HL7 refuse les tableaux vides.
    for (const r of declared) if (r.interaction) expect(r.interaction.length).toBeGreaterThan(0);
  });
});

describe('FHIR : dossier de la bénéficiaire', () => {
  it('renvoie tout le dossier en Bundle avec des codes standard', async () => {
    const { token, userId, childId } = await fullRecord();
    const response = await request(app).get(`/api/fhir/Patient/${userId}/$everything`).set(bearer(token));

    expect(response.status).toBe(200);
    const bundle = response.body as Bundle;
    expect(bundle.type).toBe('searchset');
    expect((bundle as unknown as { link: { relation: string; url: string }[] }).link[0]).toMatchObject({
      relation: 'self',
    });
    expect(bundle.total).toBe(bundle.entry.length);
    for (const entry of bundle.entry) {
      expect(entry.fullUrl).toMatch(
        new RegExp(`/api/fhir/${entry.resource.resourceType}/${entry.resource.id}$`),
      );
    }

    const patients = ofType(bundle, 'Patient');
    expect(patients.map((p) => p.id).sort()).toEqual([userId, childId].sort());
    const PATIENT_ID = 'https://lahiyarouwadayaro.com/fhir/sid/patient';
    expect(patients.find((p) => p.id === userId)).toMatchObject({
      gender: 'female',
      name: [{ text: 'Aïcha' }],
      // Identifiant stable de la plateforme, distinct du téléphone (étape 7).
      identifier: [{ use: 'secondary', system: PATIENT_ID, value: userId }],
    });
    expect(patients.find((p) => p.id === childId)).toMatchObject({
      gender: 'male',
      identifier: [{ system: PATIENT_ID, value: childId }],
    });
    expect(ofType(bundle, 'RelatedPerson')[0]).toMatchObject({
      patient: { reference: `Patient/${childId}` },
      relationship: [{ coding: [{ code: 'MTH' }] }],
    });

    const episode = ofType(bundle, 'EpisodeOfCare')[0];
    expect(episode).toMatchObject({ status: 'active', patient: { reference: `Patient/${userId}` } });
    expect(ofType(bundle, 'Encounter')).toHaveLength(1);

    const loincCodes = ofType(bundle, 'Observation').flatMap((o) =>
      ((o.code as { coding: { system: string; code: string }[] }).coding ?? [])
        .filter((c) => c.system === 'http://loinc.org')
        .map((c) => c.code),
    );
    // Toute observation dit qui l'a déclarée et quand (bonnes pratiques du validateur HL7).
    for (const o of ofType(bundle, 'Observation')) {
      expect(o.performer).toBeDefined();
      expect(o.effectiveDateTime ?? o.effectivePeriod).toBeDefined();
    }
    expect(loincCodes).toEqual(expect.arrayContaining(['8665-2', '11779-6', '49051-6', '8339-4', '8659-5']));

    const immunization = ofType(bundle, 'Immunization')[0];
    expect(immunization).toMatchObject({
      status: 'completed',
      patient: { reference: `Patient/${childId}` },
      primarySource: false,
      // Codes admis par le CodeSystem immunization-origin : provider, record, recall, school.
      reportOrigin: { coding: [{ code: 'recall' }] },
      protocolApplied: [{ doseNumberPositiveInt: 2 }],
      location: { display: 'CSI Lazaret' },
    });
    const systems = (immunization?.vaccineCode as { coding: { system: string; code: string }[] }).coding;
    expect(systems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ system: 'http://hl7.org/fhir/sid/cvx', code: '198' }),
        expect.objectContaining({ system: 'http://www.whocc.no/atc', code: 'J07CA11' }),
      ]),
    );
  });

  it("limite le dossier d'un enfant à ce qui le concerne", async () => {
    const { token, childId } = await fullRecord();
    const response = await request(app).get(`/api/fhir/Patient/${childId}/$everything`).set(bearer(token));
    expect(response.status).toBe(200);
    const types = resources(response.body)
      .map((r) => r.resourceType)
      .sort();
    expect(types).toEqual(['Immunization', 'Observation', 'Patient', 'RelatedPerson']);
  });

  it('cherche par type et par patient, sous les deux formes admises', async () => {
    const { token, userId } = await fullRecord();
    const plain = await request(app).get(`/api/fhir/Observation?patient=${userId}`).set(bearer(token));
    const prefixed = await request(app)
      .get(`/api/fhir/Observation?patient=Patient/${userId}`)
      .set(bearer(token));
    expect(plain.status).toBe(200);
    expect(plain.body.total).toBeGreaterThan(0);
    expect(prefixed.body.total).toBe(plain.body.total);
    expect(resources(plain.body).every((r) => r.resourceType === 'Observation')).toBe(true);

    const patient = await request(app).get(`/api/fhir/Patient/${userId}`).set(bearer(token));
    expect(patient.status).toBe(200);
    expect(patient.body.resourceType).toBe('Patient');
  });
});

describe('FHIR : contrôle des accès', () => {
  it("refuse le dossier d'une autre femme (404, sans révéler qu'il existe)", async () => {
    const owner = await fullRecord();
    const other = await registerUser({ name: 'Fati' });
    const response = await request(app)
      .get(`/api/fhir/Patient/${owner.userId}/$everything`)
      .set(bearer(other.token));
    expect(response.status).toBe(404);
    expect(response.body.resourceType).toBe('OperationOutcome');
    expect(response.body.issue[0].code).toBe('not-found');
  });

  it("n'ouvre le dossier à l'agent qu'avec le consentement de la bénéficiaire", async () => {
    const woman = await fullRecord();
    const agent = await registerRelais();
    const url = `/api/fhir/Patient/${woman.userId}/$everything`;

    await assignToRelais(woman.userId, agent.userId, false);
    expect((await request(app).get(url).set(bearer(agent.token))).status).toBe(404);

    await assignToRelais(woman.userId, agent.userId, true);
    const response = await request(app).get(url).set(bearer(agent.token));
    expect(response.status).toBe(200);
    expect(ofType(response.body, 'Practitioner')[0]).toMatchObject({ id: agent.userId });
    expect(ofType(response.body, 'Patient').find((p) => p.id === woman.userId)).toMatchObject({
      generalPractitioner: [{ reference: `Practitioner/${agent.userId}` }],
    });
  });

  it('ferme le suivi de santé aux administrateurs, mais leur ouvre les zones', async () => {
    const woman = await fullRecord();
    const { token } = await loginAdmin();
    const record = await request(app).get(`/api/fhir/Patient/${woman.userId}`).set(bearer(token));
    expect(record.status).toBe(403);
    expect(record.body.resourceType).toBe('OperationOutcome');

    const region = await Zone.create({ nom: 'Maradi', type: 'region' });
    await Zone.create({ nom: 'Dakoro', type: 'departement', parent: region._id });
    const locations = await request(app).get('/api/fhir/Location').set(bearer(token));
    expect(locations.status).toBe(200);
    const dakoro = resources(locations.body).find((r) => r.name === 'Dakoro');
    expect(dakoro).toMatchObject({ partOf: { reference: `Location/${region._id.toString()}` } });
  });

  it('exige une connexion et répond en OperationOutcome', async () => {
    const response = await request(app).get('/api/fhir/Location');
    expect(response.status).toBe(401);
    expect(response.body.issue[0].code).toBe('login');
  });

  it('rejette un type ou une opération non pris en charge', async () => {
    const { token, userId } = await registerUser();
    const badType = await request(app).get(`/api/fhir/Medication?patient=${userId}`).set(bearer(token));
    expect(badType.status).toBe(422);
    expect(badType.body.resourceType).toBe('OperationOutcome');
    const badOperation = await request(app).get(`/api/fhir/Patient/${userId}/$summary`).set(bearer(token));
    expect(badOperation.status).toBe(422);
  });
});

describe('FHIR : codes locaux et narratif', () => {
  it('publie chaque système de codes local, sans connexion', async () => {
    const list = await request(app).get('/api/fhir/CodeSystem');
    expect(list.status).toBe(200);
    const ids = resources(list.body).map((r) => r.id);
    expect(ids).toEqual(['vaccin', 'methode-pf', 'signe-danger', 'consultation', 'episode', 'type-zone']);

    const vaccin = await request(app).get('/api/fhir/CodeSystem/vaccin');
    expect(vaccin.status).toBe(200);
    expect(vaccin.body).toMatchObject({
      resourceType: 'CodeSystem',
      url: 'https://lahiyarouwadayaro.com/fhir/CodeSystem/vaccin',
      status: 'active',
      content: 'complete',
    });
    const codes = (vaccin.body.concept as { code: string }[]).map((c) => c.code);
    expect(codes).toEqual(expect.arrayContaining(['bcg', 'penta-2', 'td-1']));
    expect(vaccin.body.count).toBe(codes.length);

    const signes = await request(app).get('/api/fhir/CodeSystem/signe-danger');
    expect(signes.body.concept).toEqual(
      expect.arrayContaining([{ code: 'forte-fievre', display: 'Forte fièvre' }]),
    );
    expect((await request(app).get('/api/fhir/CodeSystem/inconnu')).status).toBe(404);
  });

  it('donne à chaque ressource un narratif dont le HTML est échappé', async () => {
    const { token, userId } = await registerUser({ name: 'Awa <b>test</b> & "co"' });
    const response = await request(app).get(`/api/fhir/Patient/${userId}/$everything`).set(bearer(token));
    for (const r of resources(response.body)) {
      expect(r.text).toMatchObject({ status: 'generated' });
    }
    const div = (resources(response.body)[0]?.text as { div: string }).div;
    expect(div).toMatch(/^<div xmlns="http:\/\/www\.w3\.org\/1999\/xhtml">/);
    expect(div).toContain('Awa &lt;b&gt;test&lt;/b&gt; &amp; &quot;co&quot;');
    expect(div).not.toContain('<b>');
  });
});

describe('FHIR : terminologies', () => {
  it('donne un code standard à chaque famille de vaccin du calendrier de départ', () => {
    for (const vaccine of VACCINES) {
      const famille = splitVaccineCode(vaccine.code).famille;
      expect(VACCINE_CODES[famille]).toBeDefined();
      expect(vaccineCodings(vaccine.code, vaccine.nom).length).toBeGreaterThan(1);
    }
  });

  it('ajoute le type de vaccin du kit SMART de l’OMS (IMMZ.Z) à chaque famille', () => {
    const IMMZ = 'http://smart.who.int/immunizations/CodeSystem/IMMZ.Z';
    for (const vaccine of VACCINES) {
      const systems = vaccineCodings(vaccine.code, vaccine.nom).map((c) => c.system);
      expect(systems).toContain(IMMZ);
      // Les codes standard d'abord, le code local en dernier.
      expect(systems[systems.length - 1]).toBe('https://lahiyarouwadayaro.com/fhir/CodeSystem/vaccin');
    }
    expect(vaccineCodings('penta-3', 'Penta 3')).toContainEqual({
      system: IMMZ,
      code: 'DE29',
      display: 'Pentavalent vaccines',
    });
  });

  it('sépare famille et numéro de dose', () => {
    expect(splitVaccineCode('penta-2')).toEqual({ famille: 'penta', dose: 2 });
    expect(splitVaccineCode('vpo-0')).toEqual({ famille: 'vpo', dose: 0 });
    expect(splitVaccineCode('bcg')).toEqual({ famille: 'bcg', dose: null });
  });
});
