import { Router } from 'express';

import * as nutrition from '../controllers/nutrition.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { listNutritionValidator, nutritionForMeValidator } from '../validators/sante.validator';

const router = Router();

// Public, comme les conseils : contenu éditorial lisible sans compte.
router.get('/', listNutritionValidator, validate, nutrition.list);
router.get('/pour-moi', requireAuth(), nutritionForMeValidator, validate, nutrition.forMe);

export default router;
