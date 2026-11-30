import { Router } from 'express';

import * as voice from '../controllers/voice.controller';
import { audit } from '../middlewares/audit.middleware';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { objectIdParam } from '../validators/common';
import { voiceAudioValidator } from '../validators/voice.validator';

// Écoute des messages vocaux (agents et équipe). Le fichier lui-même est
// servi par un lien signé de 5 minutes : la balise <audio> du navigateur ne
// peut pas envoyer le jeton de connexion.
const router = Router();

router.get(
  '/:id/lien',
  requireAuth(),
  requireRole('relais', 'admin'),
  objectIdParam(),
  validate,
  audit('vocal.ecoute', 'vocal'),
  voice.listenLink,
);
router.get('/:id/audio', objectIdParam(), voiceAudioValidator, validate, voice.audio);

export default router;
