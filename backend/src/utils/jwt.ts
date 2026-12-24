import jwt from 'jsonwebtoken';

import { env } from '../config/env';

export interface JwtPayload {
  /** id Mongo de l'utilisateur (subject). */
  sub: string;
  /**
   * User.tokenVersion au moment de la signature. Incrémenté au changement de
   * mot de passe ou à la désactivation du compte : tous les anciens tokens
   * deviennent alors invalides (vérifié par requireAuth).
   */
  v: number;
}

/**
 * Seul algorithme accepté, à la signature comme à la vérification (OWASP ASVS
 * V9.1.2) : jamais « none », jamais un algorithme choisi par le jeton.
 */
const ALGORITHM = 'HS256';
/** Émetteur et destinataire des jetons de session (ASVS V9.2.3). */
export const TOKEN_ISSUER = 'https://api.lahiyarouwadayaro.com';
export const TOKEN_AUDIENCE = 'lahiyarouwa-api';
/**
 * Jetons émis avant l'ajout de `iss` / `aud` (24/12/2026) : acceptés jusqu'à
 * leur expiration naturelle (7 jours au plus), pour ne déconnecter personne.
 * Après cette date, un jeton sans `aud` est refusé. Ce bloc pourra être retiré.
 */
const LEGACY_TOKENS_UNTIL = Date.parse('2027-01-01T00:00:00Z');

export function signToken(payload: JwtPayload, expiresIn: string = env.jwtExpiresIn): string {
  return jwt.sign(payload, env.jwtSecret, {
    algorithm: ALGORITHM,
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string, now = Date.now()): JwtPayload {
  // Signature, algorithme et expiration (exp, nbf) vérifiés par la bibliothèque.
  const payload = jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] }) as JwtPayload & {
    iss?: string;
    aud?: string | string[];
  };
  const legacy = payload.iss === undefined && payload.aud === undefined && now < LEGACY_TOKENS_UNTIL;
  if (!legacy && (payload.iss !== TOKEN_ISSUER || payload.aud !== TOKEN_AUDIENCE)) {
    throw new jwt.JsonWebTokenError('Jeton non destiné à cette API.');
  }
  return payload;
}
