import { body, query } from 'express-validator';

export const listNotificationsValidator = [
  query('depuis').optional({ values: 'falsy' }).isISO8601().withMessage('Date invalide.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limite invalide (1 à 100).').toInt(),
];

/** Sans `ids` : tout marquer comme lu. */
export const markReadValidator = [
  body('ids').optional().isArray({ max: 100 }).withMessage('Liste invalide.'),
  body('ids.*').isMongoId().withMessage('Notification invalide.'),
];

export const broadcastValidator = [
  body('titre').isString().trim().notEmpty().withMessage('Titre requis.').isLength({ max: 120 }),
  body('corps').isString().trim().notEmpty().withMessage('Message requis.').isLength({ max: 500 }),
  body('zone').optional({ values: 'falsy' }).isMongoId().withMessage('Zone invalide.'),
  body('relais').optional({ values: 'falsy' }).isMongoId().withMessage('Agent invalide.'),
];
