import jwt from 'jsonwebtoken';
import request from 'supertest';

import { User } from '../src/models/User';
import { TOKEN_AUDIENCE, TOKEN_ISSUER, verifyToken } from '../src/utils/jwt';
import { app, bearer, loginAdmin, registerRelais, registerUser, useTestDatabase } from './helpers';

useTestDatabase();

// Contrôles OWASP ASVS niveau 2 vérifiés automatiquement (docs/securite-asvs.md).

describe('Sécurité : en-têtes HTTP', () => {
  it('politique de contenu stricte, pas de cadre, pas de cache', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('Sécurité : jetons de session (JWT)', () => {
  const sign = (payload: object, options: jwt.SignOptions = {}, secret = 'test-secret') =>
    jwt.sign(payload, secret, { expiresIn: '1h', ...options });

  it('porte émetteur et destinataire ; les sessions des agents et admins sont plus courtes', async () => {
    const woman = await registerUser();
    const womanClaims = jwt.decode(woman.token) as jwt.JwtPayload;
    expect(womanClaims).toMatchObject({ iss: TOKEN_ISSUER, aud: TOKEN_AUDIENCE });

    const admin = await loginAdmin();
    const adminClaims = jwt.decode(admin.token) as jwt.JwtPayload;
    expect(adminClaims.exp! - adminClaims.iat!).toBe(12 * 3600);
  });

  it('refuse « none », une autre clé, un autre destinataire ou un jeton expiré', async () => {
    const { userId } = await registerUser();
    const claims = { sub: userId, v: 0 };
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(
      JSON.stringify({ ...claims, iss: TOKEN_ISSUER, aud: TOKEN_AUDIENCE }),
    ).toString('base64url')}.`;
    const tokens = [
      unsigned,
      sign(claims, { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE }, 'autre-secret'),
      sign(claims, { issuer: TOKEN_ISSUER, audience: 'autre-api' }),
      sign(claims, { issuer: 'https://ailleurs.example', audience: TOKEN_AUDIENCE }),
      sign(claims, { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE, algorithm: 'HS512' }),
      jwt.sign(
        { ...claims, iss: TOKEN_ISSUER, aud: TOKEN_AUDIENCE, exp: Math.floor(Date.now() / 1000) - 10 },
        'test-secret',
      ),
    ];
    for (const token of tokens) {
      const res = await request(app).get('/api/auth/me').set(bearer(token));
      expect(res.status).toBe(401);
    }
  });

  it('accepte les anciens jetons sans destinataire jusqu’à leur expiration, pas après', () => {
    const legacy = sign({ sub: 'abc', v: 0 }, { expiresIn: '30d' });
    expect(verifyToken(legacy, Date.parse('2026-12-28T00:00:00Z')).sub).toBe('abc');
    expect(() => verifyToken(legacy, Date.parse('2027-01-02T00:00:00Z'))).toThrow();
  });
});

describe('Sécurité : changement d’e-mail (ré-authentification)', () => {
  it('exige le mot de passe actuel d’une bénéficiaire', async () => {
    const { token } = await registerUser({ password: 'secret1' });
    const auth = bearer(token);

    const missing = await request(app).patch('/api/auth/me').set(auth).send({ email: 'awa@example.com' });
    expect(missing.status).toBe(422);
    expect(missing.body.errors.currentPassword).toBeDefined();

    const wrong = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: 'awa@example.com', currentPassword: 'mauvais' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.errors.currentPassword).toMatch(/incorrect/);

    const ok = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: 'awa@example.com', currentPassword: 'secret1' });
    expect(ok.status).toBe(200);
    expect(ok.body.email).toBe('awa@example.com');

    // Retirer l'e-mail est aussi un changement ; les autres champs n'exigent rien.
    const clear = await request(app).patch('/api/auth/me').set(auth).send({ email: '' });
    expect(clear.status).toBe(422);
    const name = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ name: 'Awa B.', email: 'awa@example.com' });
    expect(name.status).toBe(200);
  });

  it('efface l’e-mail (avec le mot de passe) et la date de naissance', async () => {
    const { token } = await registerUser({ password: 'secret1' });
    const auth = bearer(token);
    await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: 'awa@example.com', birthDate: '1995-03-01', currentPassword: 'secret1' })
      .expect(200);
    const cleared = await request(app)
      .patch('/api/auth/me')
      .set(auth)
      .send({ email: null, birthDate: null, currentPassword: 'secret1' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.email ?? null).toBeNull();
    expect(cleared.body.birthDate ?? null).toBeNull();
  });

  it('interdit à un agent ou un admin de changer seul l’e-mail de sa double authentification', async () => {
    const agent = await registerRelais();
    await User.updateOne({ _id: agent.userId }, { email: 'agent@example.com' });
    const agentTry = await request(app)
      .patch('/api/auth/me')
      .set(bearer(agent.token))
      .send({ email: '', currentPassword: 'secret1' });
    expect(agentTry.status).toBe(422);
    expect(agentTry.body.errors.email).toMatch(/administrateur/);
    expect((await User.findById(agent.userId))?.email).toBe('agent@example.com');

    const admin = await loginAdmin();
    const adminTry = await request(app)
      .patch('/api/auth/me')
      .set(bearer(admin.token))
      .send({ email: 'pirate@example.com', currentPassword: 'admin-password' });
    expect(adminTry.status).toBe(422);
  });
});
