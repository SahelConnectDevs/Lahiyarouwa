import { query } from 'express-validator';

import { LANGUES } from '../models/Conseil';

/** Paramètres d'un envoi de message vocal (l'audio est le corps brut de la requête). */
export const voiceUploadValidator = [
  query('duree').optional().isInt({ min: 1, max: 180 }).withMessage('Durée invalide (1 à 180 s).').toInt(),
  query('langue').optional().isIn(LANGUES).withMessage('Langue invalide.'),
];

/** Lien d'écoute signé. */
export const voiceAudioValidator = [
  query('exp').isInt().withMessage('Lien invalide.').toInt(),
  query('sig').isString().isLength({ min: 20, max: 100 }).withMessage('Lien invalide.'),
];
