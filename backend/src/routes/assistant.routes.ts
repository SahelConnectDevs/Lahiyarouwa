import { Router } from 'express';

import * as assistant from '../controllers/assistant.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { assistantRateLimit } from '../middlewares/rateLimit.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  askValidator,
  faqIdParam,
  feedbackValidator,
  starterValidator,
} from '../validators/assistant.validator';

// Assistant santé (FAQ validée, recherche par le sens sur le VPS).
// Compte requis : limite les abus et le coût de calcul.
const router = Router();
router.use(requireAuth());

router.post('/question', assistantRateLimit, askValidator, validate, assistant.ask);
router.post('/avis', feedbackValidator, validate, assistant.feedback);
router.get('/suggestions', starterValidator, validate, assistant.starter);
router.get('/faq/:id', faqIdParam, validate, assistant.getFaq);
router.get('/langues', assistant.languages);

export default router;
