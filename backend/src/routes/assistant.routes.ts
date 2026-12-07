import { Router } from 'express';

import * as assistant from '../controllers/assistant.controller';
import * as voice from '../controllers/voice.controller';
import { audioBody } from '../middlewares/audioBody.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { assistantRateLimit, voiceRateLimit } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  askValidator,
  faqIdParam,
  feedbackValidator,
  starterValidator,
} from '../validators/assistant.validator';
import { voiceUploadValidator } from '../validators/voice.validator';

// Assistant santé (FAQ validée, recherche par le sens sur le VPS).
// Compte requis : limite les abus et le coût de calcul.
const router = Router();
// Public : langues activées par l'équipe (aucune donnée personnelle). L'app
// en a besoin avant la connexion, pour proposer le hausa et le zarma.
router.get('/langues', assistant.languages);
router.use(requireAuth());

router.post('/question', assistantRateLimit, askValidator, validate, assistant.ask);
router.post('/avis', feedbackValidator, validate, assistant.feedback);
router.get('/suggestions', starterValidator, validate, assistant.starter);
router.get('/faq/:id', faqIdParam, validate, assistant.getFaq);
// Message vocal pour l'agent (l'assistant ne l'écoute pas : il est transmis).
router.post('/vocal', voiceRateLimit, voiceUploadValidator, validate, audioBody, voice.sendFromAssistant);

export default router;
