import { Router } from 'express';

import * as pf from '../controllers/pf.controller';
import * as voice from '../controllers/voice.controller';
import { audit } from '../middlewares/audit.middleware';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { updateAlertValidator } from '../validators/admin.validator';
import { objectIdParam } from '../validators/common';
import {
  beneficiariesQueryValidator,
  followUpValidator,
  registerBeneficiaryValidator,
  relaisAlertsQueryValidator,
} from '../validators/pf.validator';

// Espace de l'agent communautaire : réservé au rôle 'relais', et limité à
// ses propres bénéficiaires (voir services/relais.service.ts).
const router = Router();
router.use(requireAuth(), requireRole('relais'));

router.get('/tableau-de-bord', pf.relaisDashboard);
router.get('/beneficiaires', beneficiariesQueryValidator, validate, pf.relaisBeneficiaries);
router.post(
  '/beneficiaires',
  registerBeneficiaryValidator,
  validate,
  audit('beneficiaire.inscription'),
  pf.relaisRegisterBeneficiary,
);
router.get('/a-relancer', pf.relaisToFollowUp);
router.get('/zones', pf.relaisZones);
// Consultation d'une fiche (avec son suivi de santé si elle l'a partagé) : journalisée.
router.get(
  '/beneficiaires/:id',
  objectIdParam(),
  validate,
  audit('beneficiaire.consultation', 'user'),
  pf.relaisBeneficiary,
);
router.get('/beneficiaires/:id/suivis', objectIdParam(), validate, pf.relaisFollowUps);
router.post(
  '/beneficiaires/:id/suivis',
  objectIdParam(),
  followUpValidator,
  validate,
  audit('suivi.create', 'user'),
  pf.relaisAddFollowUp,
);
router.get('/alertes', relaisAlertsQueryValidator, validate, pf.relaisAlerts);
router.get('/vocaux', voice.relaisList);
router.patch(
  '/alertes/:id',
  objectIdParam(),
  updateAlertValidator,
  validate,
  audit('alerte.update', 'alerte'),
  pf.relaisUpdateAlert,
);

export default router;
