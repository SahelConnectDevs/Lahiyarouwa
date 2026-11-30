import rateLimit from 'express-rate-limit';

import { env } from '../config/env';

// En test, chaque fichier enchaîne des dizaines de requêtes depuis la même
// IP : on garde les limiteurs actifs (pour que le code soit exercé) mais
// avec un plafond qui ne gêne pas la suite.
const isTest = env.nodeEnv === 'test';

/**
 * Anti brute-force sur /auth/login : 10 tentatives / 15 min par IP.
 * Répond au format { message } déjà géré par le client mobile
 * (ServerException, statusCode 429).
 */
export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives de connexion. Réessaie dans quelques minutes.' },
});

/**
 * Saisie et renvoi du code de double authentification : 20 requêtes / 15 min
 * par IP, en plus du plafond d'essais par connexion (twoFactor.service.ts).
 */
export const loginCodeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de tentatives. Réessaie dans quelques minutes.' },
});

/** Mot de passe oublié : 5 demandes / heure par IP (en plus de 1 lien / 2 min par compte). */
export const passwordResetRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de demandes. Réessaie dans une heure.' },
});

/** Limite la création de comptes en masse : 10 inscriptions / heure par IP. */
export const registerRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Trop d'inscriptions depuis cette connexion. Réessaie plus tard." },
});

/** Garde-fou global sur toute l'API : 300 requêtes / 15 min par IP. */
export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 100000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Trop de requêtes. Réessaie dans quelques minutes.' },
});

/**
 * Assistant santé : 30 questions / 10 min par compte (le calcul se fait sur
 * le VPS). La clé est l'utilisatrice connectée, pas l'IP (réseaux mobiles partagés).
 */
/** Messages vocaux : 20 envois par heure et par compte. */
export const voiceRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?._id.toString() ?? 'anonyme',
  message: { message: 'Vous avez envoyé beaucoup de messages vocaux. Réessayez dans un moment.' },
});

export const assistantRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: isTest ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?._id.toString() ?? 'anonyme',
  message: { message: 'Vous avez posé beaucoup de questions. Réessayez dans quelques minutes.' },
});
