import { existsSync } from 'node:fs';
import path from 'node:path';

import request from 'supertest';

import { Alert } from '../src/models/Alert';
import { VoiceMessage } from '../src/models/VoiceMessage';
import { purgeOld, voiceDir } from '../src/services/voice.service';
import {
  app,
  assignToRelais,
  bearer,
  loginAdmin,
  registerRelais,
  registerUser,
  useTestDatabase,
} from './helpers';

useTestDatabase();

/** Petit fichier M4A (signature « ftyp » aux octets 4 à 8), suffisant pour les contrôles de format. */
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypM4A '), Buffer.alloc(64, 1)]);

async function fileOf(id: string): Promise<string> {
  const doc = await VoiceMessage.findById(id).select('+fichier');
  return path.join(voiceDir(), doc!.fichier);
}

async function signalWithVoice(token: string) {
  const alert = await request(app).post('/api/alertes').set(bearer(token)).send({ signe: 'Forte fièvre' });
  const voice = await request(app)
    .post(`/api/alertes/${alert.body.id}/vocal?duree=12`)
    .set(bearer(token))
    .set('Content-Type', 'audio/mp4')
    .send(m4a);
  return { alertId: alert.body.id as string, voice };
}

describe('Messages vocaux', () => {
  it('joint un vocal à un signalement, que l’agent écoute par un lien signé', async () => {
    const agent = await registerRelais();
    const woman = await registerUser();
    await assignToRelais(woman.userId, agent.userId, false);

    const { alertId, voice } = await signalWithVoice(woman.token);
    expect(voice.status).toBe(201);
    expect(voice.body).toMatchObject({ duree: 12 });
    expect(existsSync(await fileOf(voice.body.id))).toBe(true);

    // Une seule fois par alerte.
    const again = await request(app)
      .post(`/api/alertes/${alertId}/vocal`)
      .set(bearer(woman.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(again.status).toBe(409);

    // L'agent voit l'alerte avec son vocal, même sans partage du suivi (comme le signe lui-même).
    const alerts = await request(app).get('/api/relais/alertes').set(bearer(agent.token));
    expect(alerts.body[0].vocal).toMatchObject({ id: voice.body.id, duree: 12 });
    const list = await request(app).get('/api/relais/vocaux').set(bearer(agent.token));
    expect(list.body[0]).toMatchObject({ contexte: 'alerte', alerte: { signe: 'Forte fièvre' } });
    expect(list.body[0]).not.toHaveProperty('fichier');

    const link = await request(app).get(`/api/vocaux/${voice.body.id}/lien`).set(bearer(agent.token));
    expect(link.status).toBe(200);
    const audio = await request(app).get(link.body.url);
    expect(audio.status).toBe(200);
    expect(audio.headers['content-type']).toBe('audio/mp4');
    expect(audio.headers['cache-control']).toBe('private, no-store');
    expect(Buffer.from(audio.body).equals(m4a)).toBe(true);
    expect((await VoiceMessage.findById(voice.body.id))?.ecouteLe).toBeInstanceOf(Date);

    // Lien falsifié ou expiré : 404.
    const forged = link.body.url.replace(/sig=[^&]+/, 'sig=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    expect((await request(app).get(forged)).status).toBe(404);
    const expired = link.body.url.replace(/exp=\d+/, 'exp=1000');
    expect((await request(app).get(expired)).status).toBe(404);
  });

  it('depuis l’assistant : envoyé à l’agent, ou à l’équipe si elle n’en a pas', async () => {
    const agent = await registerRelais();
    const withAgent = await registerUser();
    await assignToRelais(withAgent.userId, agent.userId, true);
    const alone = await registerUser();

    const sent = await request(app)
      .post('/api/assistant/vocal?langue=ha&duree=8')
      .set(bearer(withAgent.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(sent.status).toBe(201);
    expect(sent.body.message).toMatch(/agent communautaire/);

    const toTeam = await request(app)
      .post('/api/assistant/vocal')
      .set(bearer(alone.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(toTeam.body.message).toMatch(/équipe/);

    const admin = await loginAdmin();
    const adminList = await request(app).get('/api/admin/vocaux').set(bearer(admin.token));
    expect(adminList.body.map((v: { id: string }) => v.id)).toEqual([toTeam.body.id]);
    // L'équipe n'écoute pas les messages adressés à un agent.
    const denied = await request(app).get(`/api/vocaux/${sent.body.id}/lien`).set(bearer(admin.token));
    expect(denied.status).toBe(404);
    const other = await registerRelais('Autre');
    const notMine = await request(app).get(`/api/vocaux/${sent.body.id}/lien`).set(bearer(other.token));
    expect(notMine.status).toBe(404);
    const woman = await request(app).get(`/api/vocaux/${sent.body.id}/lien`).set(bearer(withAgent.token));
    expect(woman.status).toBe(403);
  });

  it('refuse un format inconnu, un contenu qui ne correspond pas, l’alerte d’une autre', async () => {
    const woman = await registerUser();
    const other = await registerUser();
    const alert = await request(app)
      .post('/api/alertes')
      .set(bearer(woman.token))
      .send({ signe: 'Convulsions' });
    const url = `/api/alertes/${alert.body.id}/vocal`;

    const text = await request(app)
      .post(url)
      .set(bearer(woman.token))
      .set('Content-Type', 'text/plain')
      .send('bonjour');
    expect(text.status).toBe(415);
    const fake = await request(app)
      .post(url)
      .set(bearer(woman.token))
      .set('Content-Type', 'audio/mp4')
      .send(Buffer.alloc(64, 7));
    expect(fake.status).toBe(422);
    const stolen = await request(app)
      .post(url)
      .set(bearer(other.token))
      .set('Content-Type', 'audio/mp4')
      .send(m4a);
    expect(stolen.status).toBe(404);
  });

  it('supprimé avec le compte, et effacé après un an', async () => {
    const woman = await registerUser();
    const { voice } = await signalWithVoice(woman.token);
    const file = await fileOf(voice.body.id);

    const old = await registerUser();
    const { alertId, voice: oldVoice } = await signalWithVoice(old.token);
    const oldFile = await fileOf(oldVoice.body.id);
    await VoiceMessage.updateOne({ _id: oldVoice.body.id }, { date: new Date('2020-01-01') });
    expect(await purgeOld()).toBe(1);
    expect(existsSync(oldFile)).toBe(false);
    expect((await Alert.findById(alertId))?.vocal).toBeUndefined();

    const deleted = await request(app)
      .delete('/api/auth/me')
      .set(bearer(woman.token))
      .send({ password: 'secret1' });
    expect(deleted.status).toBe(204);
    expect(await VoiceMessage.countDocuments({ user: woman.userId })).toBe(0);
    expect(existsSync(file)).toBe(false);
  });
});
