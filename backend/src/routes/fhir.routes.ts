import { Router, type NextFunction, type Request, type Response } from 'express';

import * as fhir from '../controllers/fhir.controller';
import { audit } from '../middlewares/audit.middleware';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { objectIdParam } from '../validators/common';
import { fhirOperationValidator, fhirSearchValidator } from '../validators/fhir.validator';

// Façade FHIR R4 en lecture seule, montée sous /api/fhir (voir NORMES.md).
const router = Router();

/** Le suivi de santé n'est lisible que par la femme elle-même ou son agent consentie — jamais par un admin. */
const healthRecord = [requireAuth(), requireRole('user', 'relais')];

/** Journalise les lectures faites par un agent (comme GET /relais/beneficiaires/:id). */
const auditAgentRead = (action: string) => {
  const middleware = audit(action, 'user');
  return (req: Request, res: Response, next: NextFunction) =>
    req.user?.role === 'relais' ? middleware(req, res, next) : next();
};

router.get('/metadata', fhir.metadata);
// Terminologie publique : les adresses canoniques de nos codes locaux y redirigent (website/.htaccess).
router.get('/CodeSystem', fhir.codeSystems);
router.get('/CodeSystem/:id', fhir.readCodeSystem);

router.get('/Location', requireAuth(), fhir.locations);
router.get('/Location/:id', requireAuth(), objectIdParam(), validate, fhir.readLocation);

router.get(
  '/Patient/:id',
  ...healthRecord,
  objectIdParam(),
  validate,
  auditAgentRead('fhir.lecture'),
  fhir.readPatient,
);
router.get(
  '/Patient/:id/:operation',
  ...healthRecord,
  objectIdParam(),
  fhirOperationValidator,
  validate,
  auditAgentRead('fhir.dossier'),
  fhir.everything,
);
router.get(
  '/:type',
  ...healthRecord,
  fhirSearchValidator,
  validate,
  auditAgentRead('fhir.recherche'),
  fhir.search,
);

router.use(fhir.unknownRoute);
router.use(fhir.errorHandler);

export default router;
