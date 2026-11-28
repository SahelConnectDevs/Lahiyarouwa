import { Router } from 'express';

import * as notification from '../controllers/notification.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { listNotificationsValidator, markReadValidator } from '../validators/notification.validator';

// Notifications de l'utilisatrice connectée, récupérées par l'app (pas de Firebase).
const router = Router();
router.use(requireAuth());

router.get('/', listNotificationsValidator, validate, notification.list);
router.post('/lues', markReadValidator, validate, notification.markRead);

export default router;
