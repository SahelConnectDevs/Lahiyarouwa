import { Router } from 'express';

import * as sante from '../controllers/sante.controller';
import * as voice from '../controllers/voice.controller';
import { audioBody } from '../middlewares/audioBody.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { voiceRateLimit } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import { objectIdParam } from '../validators/common';
import { createAlertValidator } from '../validators/sante.validator';
import { voiceUploadValidator } from '../validators/voice.validator';

const router = Router();
router.use(requireAuth());

router.get('/', sante.listAlertes);
router.post('/', createAlertValidator, validate, sante.createAlerte);
// Message vocal joint au signalement (corps = l'audio, Content-Type audio/*).
router.post(
  '/:id/vocal',
  voiceRateLimit,
  objectIdParam(),
  voiceUploadValidator,
  validate,
  audioBody,
  voice.attachToAlert,
);

export default router;
