import request from 'supertest';

import { Zone } from '../src/models/Zone';
import { app, bearer, loginAdmin, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

type Resource = { resourceType: string; id: string; [key: string]: unknown };
type Bundle = { total: number; entry: { resource: Resource; search: { mode: string } }[] };

const MCSD = 'https://profiles.ihe.net/ITI/mCSD';
const TYPES = `${MCSD}/CodeSystem/IHE.mCSD.Organization.Location.Types`;

const names = (bundle: Bundle, mode = 'match') =>
  bundle.entry
    .filter((e) => e.search.mode === mode)
    .map((e) => `${e.resource.resourceType}:${String(e.resource.name)}`)
    .sort();

/** Maradi › Dakoro › CSI Dakoro (structure) ; Niamey désactivée › Commune V. */
async function directory() {
  const maradi = await Zone.create({ nom: 'Maradi', type: 'region', codeDhis2: 'NE_MAR' });
  const dakoro = await Zone.create({ nom: 'Dakoro', type: 'departement', parent: maradi._id });
  const csi = await Zone.create({
    nom: 'CSI Dakoro',
    type: 'structure',
    parent: dakoro._id,
    codeDhis2: 'CSI_DAK',
  });
  const niamey = await Zone.create({ nom: 'Niamey', type: 'region', actif: false });
  const cv = await Zone.create({ nom: 'Commune V', type: 'commune', parent: niamey._id });
  const { token } = await loginAdmin();
  return { auth: bearer(token), maradi, dakoro, csi, niamey, cv };
}

describe('Annuaire FHIR (IHE mCSD)', () => {
  it('publie chaque zone en Location et Organization selon les profils mCSD', async () => {
    const { auth, maradi, dakoro, csi } = await directory();

    const location = await request(app).get(`/api/fhir/Location/${csi.id}`).set(auth);
    expect(location.status).toBe(200);
    expect(location.body).toMatchObject({
      resourceType: 'Location',
      meta: { profile: [`${MCSD}/StructureDefinition/IHE.mCSD.FacilityLocation`] },
      identifier: [{ system: 'https://lahiyarouwadayaro.com/fhir/sid/dhis2-orgunit', value: 'CSI_DAK' }],
      status: 'active',
      name: 'CSI Dakoro',
      managingOrganization: { reference: `Organization/${csi.id}` },
      partOf: { reference: `Location/${dakoro.id}` },
    });
    expect(location.body.type[0].coding[0]).toEqual({ system: TYPES, code: 'facility', display: 'Facility' });
    expect(location.body.type[1].coding[0]).toMatchObject({
      code: 'structure',
      display: 'Structure de santé',
    });
    expect(location.body.physicalType).toBeUndefined();

    const org = await request(app).get(`/api/fhir/Organization/${maradi.id}`).set(auth);
    expect(org.status).toBe(200);
    expect(org.body).toMatchObject({
      resourceType: 'Organization',
      meta: { profile: [`${MCSD}/StructureDefinition/IHE.mCSD.JurisdictionOrganization`] },
      active: true,
      name: 'Maradi',
      identifier: [{ value: 'NE_MAR' }],
    });
    expect(org.body.type[0].coding[0].code).toBe('jurisdiction');
    expect(org.body.text.div).toContain('Maradi (Région)');

    const missing = await request(app).get('/api/fhir/Organization/0123456789abcdef01234567').set(auth);
    expect(missing.status).toBe(404);
    expect(missing.body.resourceType).toBe('OperationOutcome');
  });

  it('cherche par nom, type, identifiant, parent, statut et date (ITI-90)', async () => {
    const { auth, dakoro, csi, niamey } = await directory();
    const search = async (path: string) => {
      const res = await request(app).get(`/api/fhir/${path}`).set(auth);
      expect(res.status).toBe(200);
      return res.body as Bundle;
    };

    // Nom : début du nom, sans tenir compte de la casse ni des accents.
    expect(names(await search('Location?name=csi'))).toEqual(['Location:CSI Dakoro']);
    expect(names(await search('Location?name:contains=akor'))).toEqual([
      'Location:CSI Dakoro',
      'Location:Dakoro',
    ]);
    expect(names(await search('Location?name:exact=dakoro'))).toEqual([]);
    expect(names(await search('Location?type=facility'))).toEqual(['Location:CSI Dakoro']);
    expect(
      names(await search(`Location?type=${encodeURIComponent(`${TYPES}|jurisdiction`)}&name=d`)),
    ).toEqual(['Location:Dakoro']);
    expect(names(await search('Organization?identifier=NE_MAR,CSI_DAK'))).toEqual([
      'Organization:CSI Dakoro',
      'Organization:Maradi',
    ]);
    expect(names(await search(`Location?partof=Location/${dakoro.id}`))).toEqual(['Location:CSI Dakoro']);
    expect(names(await search(`Location?organization=${csi.id}`))).toEqual(['Location:CSI Dakoro']);
    // Une zone sous une zone désactivée est inactive aussi.
    expect(names(await search('Location?status=inactive'))).toEqual([
      'Location:Commune V',
      'Location:Niamey',
    ]);
    expect(names(await search('Organization?active=false'))).toEqual([
      'Organization:Commune V',
      'Organization:Niamey',
    ]);
    expect(names(await search(`Organization?_id=${niamey.id}`))).toEqual(['Organization:Niamey']);
    expect((await search('Location?_lastUpdated=gt2000-01-01')).total).toBe(5);
    expect((await search('Location?_lastUpdated=lt2000-01')).total).toBe(0);
    // Paramètre inconnu : ignoré, comme le veut FHIR par défaut.
    expect((await search('Location?_count=10')).total).toBe(5);
  });

  it('ajoute les ressources liées (_include, _revinclude) et accepte POST _search', async () => {
    const { auth } = await directory();
    const withOrg = await request(app)
      .get('/api/fhir/Location?type=facility&_include=Location:organization')
      .set(auth);
    expect(withOrg.body.total).toBe(1);
    expect(names(withOrg.body, 'include')).toEqual(['Organization:CSI Dakoro']);

    const withLoc = await request(app)
      .get('/api/fhir/Organization?name=Maradi&_revinclude=Location:organization')
      .set(auth);
    expect(names(withLoc.body, 'include')).toEqual(['Location:Maradi']);

    const posted = await request(app)
      .post('/api/fhir/Organization/_search')
      .set(auth)
      .type('form')
      .send('name=Dak&type=jurisdiction');
    expect(posted.status).toBe(200);
    expect(names(posted.body)).toEqual(['Organization:Dakoro']);
  });

  it('rejette les paramètres mal formés en OperationOutcome', async () => {
    const { auth } = await directory();
    for (const path of [
      'Location?_include=Location:partof',
      'Location?name:missing=x',
      'Location?_lastUpdated=hier',
      'Organization?active=oui',
    ]) {
      const res = await request(app).get(`/api/fhir/${path}`).set(auth);
      expect(res.status).toBe(400);
      expect(res.body.resourceType).toBe('OperationOutcome');
    }
    expect((await request(app).get('/api/fhir/Organization')).status).toBe(401);
  });

  it('déclare les profils et paramètres mCSD dans la déclaration de capacités', async () => {
    const res = await request(app).get('/api/fhir/metadata');
    const declared = res.body.rest[0].resource as {
      type: string;
      supportedProfile?: string[];
      searchParam?: { name: string }[];
    }[];
    const org = declared.find((r) => r.type === 'Organization');
    expect(org?.supportedProfile).toContain(`${MCSD}/StructureDefinition/IHE.mCSD.FacilityOrganization`);
    expect(org?.searchParam?.map((p) => p.name)).toEqual(
      expect.arrayContaining(['_id', '_lastUpdated', 'identifier', 'name', 'type', 'active', 'partof']),
    );
  });
});

describe('Zones : structures de santé', () => {
  it('une structure ne reçoit ni compte ni sous-zone', async () => {
    const { auth, csi, dakoro } = await directory();

    const child = await request(app)
      .post('/api/admin/zones')
      .set(auth)
      .send({ nom: 'Salle', type: 'quartier', parent: csi.id });
    expect(child.status).toBe(422);
    expect(child.body.errors.parent).toMatch(/structure/);

    const woman = await registerUser();
    const attach = await request(app)
      .patch(`/api/admin/users/${woman.userId}`)
      .set(auth)
      .send({ zone: csi.id });
    expect(attach.status).toBe(422);
    expect(attach.body.errors.zone).toMatch(/lieu de résidence/);

    // Une zone qui a des sous-zones ne peut pas devenir une structure.
    const retype = await request(app)
      .patch(`/api/admin/zones/${dakoro.id}`)
      .set(auth)
      .send({ type: 'structure' });
    expect(retype.status).toBe(422);
    expect(retype.body.errors.type).toBeDefined();
  });
});
