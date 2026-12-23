import { param, query } from 'express-validator';

import { SEARCHABLE_TYPES } from '../services/fhir.service';

/** Accepte « ?patient=<id> » comme « ?patient=Patient/<id> » (les deux formes sont admises par FHIR). */
export const fhirSearchValidator = [
  param('type').isIn(SEARCHABLE_TYPES).withMessage('Type de ressource non pris en charge.'),
  query('patient')
    .isString()
    .withMessage('Le paramètre patient est obligatoire.')
    .bail()
    .customSanitizer((value: string) => value.replace(/^Patient\//, ''))
    .isMongoId()
    .withMessage('Identifiant de patient invalide.'),
];

export const fhirOperationValidator = [
  param('operation').equals('$everything').withMessage('Opération non prise en charge.'),
];
