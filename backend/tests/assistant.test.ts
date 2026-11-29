import request from 'supertest';

import { AssistantQuestion } from '../src/models/AssistantQuestion';
import { FaqEntry } from '../src/models/FaqEntry';
import { seedContent } from '../src/scripts/seed';
import { mentionsDanger } from '../src/services/assistant/danger';
import { setEmbedderForTests, type Embedder } from '../src/services/assistant/embedder';
import { resetIndexCache } from '../src/services/assistant.service';
import { app, bearer, loginAdmin, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

/**
 * Modèle factice et déterministe : un axe par thème. Deux phrases du même
 * thème ont une similarité de 1, de thèmes différents 0.
 */
function fakeEmbedder(): Embedder & { calls: number } {
  const themes = ['vaccin', 'pilule', 'diarrh'];
  const fake = {
    id: 'fake',
    calls: 0,
    async embed(texts: string[]) {
      fake.calls += texts.length;
      return texts.map((t) => {
        const lower = t.toLowerCase();
        const v = themes.map((theme) => (lower.includes(theme) ? 1 : 0));
        const other = v.some(Boolean) ? 0 : 1;
        const vector = [...v, other];
        const norm = Math.hypot(...vector);
        return vector.map((x) => x / norm);
      });
    },
  };
  return fake;
}

let token: string;

beforeEach(async () => {
  await seedContent();
  resetIndexCache();
  setEmbedderForTests(null);
  token = (await registerUser()).token;
});

afterAll(() => setEmbedderForTests(undefined));

const ask = (question: string) =>
  request(app).post('/api/assistant/question').set(bearer(token)).send({ question });

describe('Assistant : recherche par mots-clés (sans modèle)', () => {
  it('retrouve la réponse validée d’une question formulée autrement', async () => {
    const res = await ask('J’ai oublié de prendre ma pilule hier, je fais quoi ?');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ statut: 'repondu', urgence: false });
    expect(res.body.reponse.question).toBe('J’ai oublié ma pilule, que faire ?');
    expect(res.body.reponse.reponse).toMatch(/dès que vous y pensez/);
  });

  it('question hors sujet : pas de réponse inventée, orientation vers l’agent', async () => {
    const res = await ask('Quel est le prix du riz au marché ?');
    expect(res.body).toMatchObject({ statut: 'inconnu', reponse: null });
    expect(res.body.message).toMatch(/agent communautaire ou au centre de santé/);
  });

  it('signe de danger : orientation vers le centre de santé, même avec une réponse', async () => {
    const res = await ask('Je saigne beaucoup et j’ai mal au ventre, que faire ?');
    expect(res.body.urgence).toBe(true);
    expect(res.body.messageUrgence).toMatch(/allez tout de suite au centre de santé/);
  });

  it('enregistre la question anonymement et accepte un avis', async () => {
    const res = await ask('Que faire si mon enfant a la diarrhée ?');
    const log = await AssistantQuestion.findById(res.body.id).lean();
    expect(log).toMatchObject({
      statut: 'repondu',
      methode: 'lexicale',
      question: 'Que faire si mon enfant a la diarrhée ?',
    });
    expect(log).not.toHaveProperty('user');

    const avis = await request(app)
      .post('/api/assistant/avis')
      .set(bearer(token))
      .send({ id: res.body.id, utile: false });
    expect(avis.status).toBe(204);
    expect((await AssistantQuestion.findById(res.body.id))?.utile).toBe(false);
  });

  it('suggestions de départ et fiche d’une question', async () => {
    const res = await request(app).get('/api/assistant/suggestions').set(bearer(token));
    expect(res.body).toHaveLength(6);
    const faq = await request(app).get(`/api/assistant/faq/${res.body[0].id}`).set(bearer(token));
    expect(faq.body.reponse.length).toBeGreaterThan(20);
  });

  it('question dépubliée : plus jamais proposée', async () => {
    await FaqEntry.updateOne({ code: 'pf-oubli-pilule' }, { publie: false });
    const res = await ask('J’ai oublié ma pilule, que faire ?');
    expect(res.body.reponse?.question).not.toBe('J’ai oublié ma pilule, que faire ?');
  });

  it('exige un compte et valide la question', async () => {
    expect((await request(app).post('/api/assistant/question').send({ question: 'Bonjour ?' })).status).toBe(
      401,
    );
    expect((await ask('a')).status).toBe(422);
  });
});

describe('Assistant : recherche par le sens (modèle)', () => {
  it('répond par similarité, et calcule les vecteurs une seule fois', async () => {
    const embedder = fakeEmbedder();
    setEmbedderForTests(embedder);

    const res = await ask('Ma fille a raté son vaccin');
    expect(res.body.statut).toBe('repondu');
    expect(['vaccin-retard', 'vaccins-bebe', 'vaccin-fievre']).toContain(
      (await FaqEntry.findById(res.body.reponse.id))?.code,
    );
    expect((await AssistantQuestion.findById(res.body.id))?.methode).toBe('semantique');

    const afterFirst = embedder.calls;
    await ask('Encore une question sur la pilule');
    // Seule la nouvelle question est calculée : les vecteurs des fiches sont en cache.
    expect(embedder.calls).toBe(afterFirst + 1);

    // Vecteurs stockés en base (jamais renvoyés aux clients).
    const stored = await FaqEntry.findOne({ code: 'vaccin-retard' }).select('+embeddings +embeddingsCle');
    expect(stored?.embeddings?.length).toBe(1 + (stored?.toObject().variantes?.length ?? 0));
  });

  it('une fiche modifiée est recalculée', async () => {
    const embedder = fakeEmbedder();
    setEmbedderForTests(embedder);
    await ask('pilule oubliée');
    const before = embedder.calls;

    const admin = await loginAdmin();
    const entry = await FaqEntry.findOne({ code: 'diarrhee-enfant' });
    await request(app)
      .patch(`/api/admin/assistant-faq/${entry?.id}`)
      .set(bearer(admin.token))
      .send({ variantes: ['Diarrhée du bébé'] });

    await ask('pilule oubliée');
    // 1 question + 2 formulations de la fiche modifiée.
    expect(embedder.calls).toBe(before + 3);
  });
});

describe('Signes de danger', () => {
  it.each([
    'Je saigne depuis ce matin',
    'Mon bébé ne bouge plus depuis hier',
    'J’ai très mal à la tête, une douleur violente, et je vois flou',
    'J’ai perdu les eaux',
    'Mon nouveau-né ne tète plus',
    'Ma fille a de la fièvre',
  ])('« %s »', (question) => {
    expect(mentionsDanger(question)).toBe(true);
  });

  it.each(['Que manger pendant la grossesse ?', 'Quand faire le vaccin BCG ?'])(
    'pas d’alerte : « %s »',
    (question) => {
      expect(mentionsDanger(question)).toBe(false);
    },
  );
});

describe('Assistant : admin', () => {
  it('statistiques et questions sans réponse, pour enrichir la base', async () => {
    await ask('Quel est le prix du riz au marché ?');
    await ask('Que faire si mon enfant a la diarrhée ?');
    const admin = await loginAdmin();

    const stats = await request(app).get('/api/admin/assistant/stats').set(bearer(admin.token));
    expect(stats.body).toMatchObject({ total: 2, repondues: 1, sansReponse: 1, tauxReponse: 50 });

    const list = await request(app)
      .get('/api/admin/assistant/questions')
      .query({ statut: 'inconnu' })
      .set(bearer(admin.token));
    expect(list.body.items.map((q: { question: string }) => q.question)).toEqual([
      'Quel est le prix du riz au marché ?',
    ]);
  });

  it('les vecteurs ne sortent jamais dans l’API admin', async () => {
    setEmbedderForTests(fakeEmbedder());
    await ask('pilule');
    const admin = await loginAdmin();
    const list = await request(app).get('/api/admin/assistant-faq').set(bearer(admin.token));
    expect(list.body.items[0]).not.toHaveProperty('embeddings');
    expect(list.body.items[0]).not.toHaveProperty('embeddingsCle');
  });
});
