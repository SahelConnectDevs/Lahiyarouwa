import request from 'supertest';

import { NutritionFiche } from '../src/models/NutritionFiche';
import { seedContent } from '../src/scripts/seed';
import { ageInMonths } from '../src/services/nutrition.service';
import { app, bearer, isoDaysAgo, loginAdmin, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

beforeEach(async () => {
  await seedContent();
});

const codes = (fiches: { code: string }[]) => fiches.map((f) => f.code);

describe('Nutrition (app)', () => {
  it('liste publique filtrée par période et par âge, sans compte', async () => {
    const res = await request(app).get('/api/nutrition').query({ periode: 'enfant', ageMois: 7 });
    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(['enfant-6-8-mois']);
    expect(res.body[0].aliments.length).toBeGreaterThan(0);

    const pregnant = await request(app).get('/api/nutrition').query({ periode: 'grossesse', semaine: 20 });
    expect(codes(pregnant.body)).toEqual(['grossesse-manger-varie', 'grossesse-fer-acide-folique']);
  });

  it('fiches de la langue choisie, ou en français si rien n’est traduit', async () => {
    const fallback = await request(app)
      .get('/api/nutrition')
      .query({ periode: 'enfant', ageMois: 7, langue: 'ha' });
    expect(codes(fallback.body)).toEqual(['enfant-6-8-mois']);
    expect(fallback.body[0].langue).toBe('fr');

    const fr = await NutritionFiche.findOne({ code: 'enfant-6-8-mois' }).lean();
    await NutritionFiche.create({
      ...fr,
      _id: undefined,
      code: 'enfant-6-8-mois-ha',
      titre: 'Abincin jariri daga wata 6 zuwa 8',
      langue: 'ha',
    });
    const hausa = await request(app)
      .get('/api/nutrition')
      .query({ periode: 'enfant', ageMois: 7, langue: 'ha' });
    expect(codes(hausa.body)).toEqual(['enfant-6-8-mois-ha']);
    expect(hausa.body[0].langue).toBe('ha');
  });

  it('ne montre pas les fiches dépubliées', async () => {
    await NutritionFiche.updateOne({ code: 'enfant-6-8-mois' }, { publie: false });
    const res = await request(app).get('/api/nutrition').query({ periode: 'enfant', ageMois: 7 });
    expect(res.body).toEqual([]);
  });

  it('« pour moi » : grossesse en cours, allaitement et âge de chaque enfant', async () => {
    const { token } = await registerUser();
    const auth = bearer(token);
    await request(app)
      .put('/api/grossesse')
      .set(auth)
      .send({ ddr: isoDaysAgo(70) });
    await request(app)
      .post('/api/enfants')
      .set(auth)
      .send({ prenom: 'Awa', dateNaissance: isoDaysAgo(220) });
    await request(app)
      .post('/api/enfants')
      .set(auth)
      .send({ prenom: 'Issa', dateNaissance: isoDaysAgo(1100) });

    const res = await request(app).get('/api/nutrition/pour-moi').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.grossesse.semaine).toBe(10);
    expect(codes(res.body.grossesse.fiches)).toContain('grossesse-fer-acide-folique');
    expect(codes(res.body.allaitement)).toEqual(['allaitement-maman']);
    expect(
      res.body.enfants.map((e: { enfant: { prenom: string }; fiches: { code: string }[] }) => [
        e.enfant.prenom,
        codes(e.fiches),
      ]),
    ).toEqual([
      ['Awa', ['enfant-6-8-mois']],
      ['Issa', ['enfant-2-5-ans']],
    ]);
  });

  it('« pour moi » exige un compte', async () => {
    expect((await request(app).get('/api/nutrition/pour-moi')).status).toBe(401);
  });

  it('âge en mois révolus', () => {
    expect(ageInMonths(new Date(2026, 0, 31), new Date(2026, 2, 30))).toBe(1);
    expect(ageInMonths(new Date(2026, 0, 15), new Date(2026, 6, 15))).toBe(6);
  });
});

describe('Nutrition (admin)', () => {
  it('CRUD des fiches avec validation', async () => {
    const admin = await loginAdmin();
    const auth = bearer(admin.token);
    const bad = await request(app)
      .post('/api/admin/nutrition')
      .set(auth)
      .send({ code: 'x y', titre: '', periode: 'adulte', ageMinMois: 99 });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.errors)).toEqual(
      expect.arrayContaining(['code', 'titre', 'contenu', 'periode', 'ageMinMois']),
    );

    const created = await request(app)
      .post('/api/admin/nutrition')
      .set(auth)
      .send({
        code: 'enfant-diarrhee',
        titre: 'Diarrhée : continuer à nourrir',
        contenu: 'Continuez le sein et les repas, donnez du SRO.',
        periode: 'enfant',
        aliments: ['SRO', 'Bouillie de riz'],
        publie: true,
      });
    expect(created.status).toBe(201);

    const list = await request(app).get('/api/admin/nutrition').query({ periode: 'enfant' }).set(auth);
    expect(list.body.items.map((f: { code: string }) => f.code)).toContain('enfant-diarrhee');
  });
});
