// Explications lues par le haut-parleur des écrans de l'app, et leurs traductions.
import request from 'supertest';

import { existsSync } from 'node:fs';

import { TabGuide } from '../src/models/TabGuide';
import { GUIDE_TABS } from '../src/services/tabGuide.service';
import { absolutePath } from '../src/services/voice.service';
import { app, bearer, loginAdmin, registerRelais, useTestDatabase } from './helpers';

useTestDatabase();

/** Petit fichier M4A (signature « ftyp »), suffisant pour les contrôles de format. */
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypM4A '), Buffer.alloc(64, 1)]);

type Guide = { onglet: string; langue: string; texte: string; audio: { url: string; langue: string } | null };
const guideOf = (body: Guide[], onglet: string) => body.find((g) => g.onglet === onglet)!;

describe('GET /api/guides', () => {
  it('renvoie le français par défaut pour chaque écran, sans compte', async () => {
    const response = await request(app).get('/api/guides?langue=ha');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(6);
    expect(response.body[0]).toEqual({
      onglet: 'accueil',
      langue: 'fr',
      texte: GUIDE_TABS.accueil.texte,
      audio: null,
    });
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
      audio: null,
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

describe('Admin : enregistrement d’une vraie voix', () => {
  it("fait écouter l'enregistrement hausa une fois publié, à la place du texte", async () => {
    const admin = await loginAdmin();
    const upload = await request(app)
      .put('/api/admin/guides/cpn/ha/audio?duree=42')
      .set(bearer(admin.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(upload.status).toBe(200);
    const row = upload.body.guides.find((g: { onglet: string }) => g.onglet === 'cpn');
    expect(row.traductions.ha).toMatchObject({
      texte: '',
      publie: false,
      audio: { duree: 42, mime: 'audio/mp4' },
    });

    // Brouillon : ni dans l'app, ni en public ; l'admin peut l'écouter.
    expect(guideOf((await request(app).get('/api/guides?langue=ha')).body, 'cpn').audio).toBeNull();
    expect((await request(app).get('/api/guides/cpn/ha/audio')).status).toBe(404);
    const preview = await request(app).get('/api/admin/guides/cpn/ha/audio').set(bearer(admin.token));
    expect(preview.status).toBe(200);
    expect(Buffer.from(preview.body).equals(m4a)).toBe(true);

    await request(app)
      .patch('/api/admin/guides/cpn/ha')
      .set(bearer(admin.token))
      .send({ texte: '', publie: true })
      .expect(200);
    const guide = guideOf((await request(app).get('/api/guides?langue=ha')).body, 'cpn');
    // Enregistrement seul : texte français en repli, voix hausa à écouter.
    expect(guide).toMatchObject({
      langue: 'fr',
      texte: GUIDE_TABS.cpn.texte,
      audio: { langue: 'ha', duree: 42 },
    });
    expect(guide.audio!.url).toMatch(/^\/guides\/cpn\/ha\/audio\?v=\d+$/);
    const file = await request(app).get(`/api${guide.audio!.url}`);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('audio/mp4');
    // Les autres langues n'en profitent pas.
    expect(guideOf((await request(app).get('/api/guides?langue=dje')).body, 'cpn').audio).toBeNull();

    // Suppression : fichier effacé, traduction vide retirée.
    const stored = await TabGuide.findOne({ onglet: 'cpn', langue: 'ha' }).lean();
    const path = absolutePath(stored!.audio!.fichier);
    expect(existsSync(path)).toBe(true);
    await request(app).delete('/api/admin/guides/cpn/ha/audio').set(bearer(admin.token)).expect(200);
    expect(existsSync(path)).toBe(false);
    expect(await TabGuide.countDocuments()).toBe(0);
  });

  it('remplace le fichier précédent et refuse un faux fichier audio', async () => {
    const admin = await loginAdmin();
    const send = (body: Buffer) =>
      request(app)
        .put('/api/admin/guides/accueil/dje/audio')
        .set(bearer(admin.token))
        .set('Content-Type', 'audio/mp4')
        .send(body);
    await send(m4a).expect(200);
    const first = (await TabGuide.findOne({ onglet: 'accueil', langue: 'dje' }).lean())!.audio!.fichier;
    await new Promise((r) => setTimeout(r, 5));
    await send(m4a).expect(200);
    const second = (await TabGuide.findOne({ onglet: 'accueil', langue: 'dje' }).lean())!.audio!.fichier;
    expect(second).not.toBe(first);
    expect(existsSync(absolutePath(first))).toBe(false);

    const fake = await send(Buffer.alloc(64, 7));
    expect(fake.status).toBe(422);
  });

  it('est réservé aux admins', async () => {
    const agent = await registerRelais();
    const response = await request(app)
      .put('/api/admin/guides/cpn/ha/audio')
      .set(bearer(agent.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(response.status).toBe(403);
  });
});
