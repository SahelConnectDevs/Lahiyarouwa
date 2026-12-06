import { Router } from 'express';

import * as tabGuide from '../controllers/tabGuide.controller';
import { validate } from '../middlewares/validate.middleware';
import { guideParams, listGuidesValidator } from '../validators/tabGuide.validator';

// Public : explications lues par le haut-parleur de chaque écran de l'app
// (contenu éditorial, sans donnée personnelle).
const router = Router();

router.get('/', listGuidesValidator, validate, tabGuide.list);
// Enregistrement d'une vraie voix (publié seulement).
router.get('/:onglet/:langue/audio', guideParams, validate, tabGuide.publicAudio);

export default router;
