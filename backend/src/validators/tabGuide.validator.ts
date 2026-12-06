import { body, param, query } from 'express-validator';

import { LANGUES } from '../models/Conseil';
import { ONGLETS } from '../models/TabGuide';

export const listGuidesValidator = [
  query('langue').optional({ values: 'falsy' }).isIn(LANGUES).withMessage('Langue invalide.'),
];

export const guideParams = [
  param('onglet').isIn(ONGLETS).withMessage('Écran inconnu.'),
  param('langue').isIn(LANGUES).withMessage('Langue invalide.'),
];

export const guideAudioValidator = [
  ...guideParams,
  query('duree').optional().isFloat({ min: 0, max: 900 }).withMessage('Durée invalide.').toFloat(),
];

export const saveGuideValidator = [
  ...guideParams,
  body('texte')
    .isString()
    .withMessage('Texte requis.')
    .isLength({ max: 3000 })
    .withMessage('3000 caractères maximum.'),
  body('publie').optional().isBoolean({ strict: true }).withMessage('publie doit valoir true ou false.'),
];
