import { body, param, query } from 'express-validator';

import { ASSISTANT_STATUTS } from '../models/AssistantQuestion';
import { LANGUES } from '../models/Conseil';
import { FAQ_CATEGORIES } from '../models/FaqEntry';
import { optionalText, paginationQuery } from './common';

const langue = (location: typeof body | typeof query) =>
  location('langue').optional().isIn(LANGUES).withMessage('Langue invalide.');

export const askValidator = [
  body('question')
    .isString()
    .withMessage('Question requise.')
    .bail()
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage('La question doit faire entre 3 et 500 caractères.'),
  langue(body),
];

export const feedbackValidator = [
  body('id').isMongoId().withMessage('Question invalide.'),
  body('utile').isBoolean({ strict: true }).withMessage('utile doit valoir true ou false.'),
];

export const starterValidator = [langue(query)];

export const faqIdParam = [param('id').isMongoId().withMessage('Identifiant invalide.')];

// --- Admin -------------------------------------------------------------------

const req = <T extends { optional: () => T }>(chain: T, partial: boolean): T =>
  partial ? chain.optional() : chain;

export const faqValidator = (partial: boolean) => [
  req(body('code'), partial)
    .isString()
    .trim()
    .toLowerCase()
    .matches(/^[a-z0-9-]{2,60}$/)
    .withMessage('Code invalide (minuscules, chiffres et tirets).'),
  req(body('question'), partial)
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Question requise.')
    .isLength({ max: 300 }),
  body('variantes').optional().isArray({ max: 30 }).withMessage('Liste invalide.'),
  body('variantes.*').isString().trim().notEmpty().isLength({ max: 300 }),
  req(body('reponse'), partial)
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Réponse requise.')
    .isLength({ max: 3000 }),
  req(body('categorie'), partial).isIn(FAQ_CATEGORIES).withMessage('Catégorie invalide.'),
  body('langue').optional().isIn(LANGUES).withMessage('Langue invalide.'),
  optionalText('valideePar', 120),
  body('ordre').optional().isInt().toInt(),
  body('publie').optional().isBoolean({ strict: true }).withMessage('publie doit valoir true ou false.'),
];

export const faqListValidator = [
  ...paginationQuery,
  query('categorie').optional().isIn(FAQ_CATEGORIES),
  query('langue').optional().isIn(LANGUES),
];

export const assistantQuestionsValidator = [
  ...paginationQuery,
  query('statut').optional({ values: 'falsy' }).isIn(ASSISTANT_STATUTS).withMessage('Statut invalide.'),
  query('utile').optional({ values: 'falsy' }).isBoolean().withMessage('utile invalide.').toBoolean(),
];

export const assistantStatsValidator = [
  query('jours')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Période invalide (1 à 365 jours).')
    .toInt(),
];
