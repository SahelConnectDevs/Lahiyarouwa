// Explications lues par le haut-parleur des écrans de l'app, et leurs traductions.
import request from 'supertest';

import { GUIDE_TABS } from '../src/services/tabGuide.service';
import { app, bearer, loginAdmin, registerRelais, useTestDatabase } from './helpers';

useTestDatabase();

describe('GET /api/guides', () => {
  it('renvoie le français par défaut pour chaque écran, sans compte', async () => {
    const response = await request(app).get('/api/guides?langue=ha');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(6);
    expect(response.body[0]).toEqual({ onglet: 'accueil', langue: 'fr', texte: GUIDE_TABS.accueil.texte });
  });

  it('refuse une langue inconnue', async () => {
    expect((await request(app).get('/api/guides?langue=en')).status).toBe(422);
  });
});

describe('Admin : traduction des explications', () => {
  it("n'utilise une traduction qu'une fois publiée", async () => {
    const admin = await loginAdmin();
    const draft = await request(app)
      .patch('/api/admin/guides/contractions/ha')
      .set(bearer(admin.token))
      .send({ texte: 'Wannan shafi…', publie: false });
    expect(draft.status).toBe(200);
    const row = draft.body.guides.find((g: { onglet: string }) => g.onglet === 'contractions');
    expect(row).toMatchObject({
      titre: 'Contractions',
      francais: GUIDE_TABS.contractions.texte,
      traductions: { ha: { texte: 'Wannan shafi…', publie: false }, dje: null },
    });
    expect(row.indications).toContain('Commencer une contraction');

    let guides = (await request(app).get('/api/guides?langue=ha')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'contractions').langue).toBe('fr');

    await request(app)
      .patch('/api/admin/guides/contractions/ha')
      .set(bearer(admin.token))
      .send({ texte: 'Wannan shafi…', publie: true })
      .expect(200);
    guides = (await request(app).get('/api/guides?langue=ha')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'contractions')).toEqual({
      onglet: 'contractions',
      langue: 'ha',
      texte: 'Wannan shafi…',
    });
    // Les autres langues gardent le français.
    guides = (await request(app).get('/api/guides?langue=dje')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'contractions').langue).toBe('fr');

    // Texte vide : la traduction est retirée.
    await request(app)
      .patch('/api/admin/guides/contractions/ha')
      .set(bearer(admin.token))
      .send({ texte: '' })
      .expect(200);
    guides = (await request(app).get('/api/guides?langue=ha')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'contractions').langue).toBe('fr');
  });

  it('permet de modifier le français, puis de revenir au texte par défaut', async () => {
    const admin = await loginAdmin();
    await request(app)
      .patch('/api/admin/guides/cpn/fr')
      .set(bearer(admin.token))
      .send({ texte: 'Nouveau texte.' })
      .expect(200);
    let guides = (await request(app).get('/api/guides')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'cpn').texte).toBe('Nouveau texte.');

    await request(app)
      .patch('/api/admin/guides/cpn/fr')
      .set(bearer(admin.token))
      .send({ texte: '' })
      .expect(200);
    guides = (await request(app).get('/api/guides')).body;
    expect(guides.find((g: { onglet: string }) => g.onglet === 'cpn').texte).toBe(GUIDE_TABS.cpn.texte);
  });

  it('refuse un écran inconnu et les comptes non admin', async () => {
    const admin = await loginAdmin();
    const unknown = await request(app)
      .patch('/api/admin/guides/inconnu/ha')
      .set(bearer(admin.token))
      .send({ texte: 'x' });
    expect(unknown.status).toBe(422);

    const agent = await registerRelais();
    expect((await request(app).get('/api/admin/guides').set(bearer(agent.token))).status).toBe(403);
  });
});
