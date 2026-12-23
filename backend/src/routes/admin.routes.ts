import { Router, type RequestHandler } from 'express';

import * as admin from '../controllers/admin.controller';
import * as voice from '../controllers/voice.controller';
import * as assistant from '../controllers/assistant.controller';
import * as notification from '../controllers/notification.controller';
import * as tabGuide from '../controllers/tabGuide.controller';
import { audit } from '../middlewares/audit.middleware';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { conseilAdmin, cpnStepAdmin, methodeAdmin, vaccinAdmin } from '../services/conseil.service';
import type { ContentService } from '../services/content.service';
import { faqAdmin } from '../services/assistant.service';
import { nutritionAdmin } from '../services/nutrition.service';
import {
  conseilListValidator,
  conseilValidator,
  auditListValidator,
  createUserValidator,
  cpnStepValidator,
  dhis2ExportValidator,
  indicatorsQueryValidator,
  listAlertsValidator,
  listUsersValidator,
  nutritionListValidator,
  nutritionValidator,
  updateAlertValidator,
  updateUserValidator,
  vaccinListValidator,
  vaccinValidator,
  zoneValidator,
} from '../validators/admin.validator';
import { guideAudioValidator, guideParams, saveGuideValidator } from '../validators/tabGuide.validator';
import { audioBodyUpTo } from '../middlewares/audioBody.middleware';
import { MAX_GUIDE_AUDIO_BYTES } from '../services/tabGuide.service';
import { objectIdParam, paginationQuery } from '../validators/common';
import {
  assistantQuestionsValidator,
  assistantStatsValidator,
  reglageValidator,
  faqListValidator,
  faqValidator,
} from '../validators/assistant.validator';
import { broadcastValidator } from '../validators/notification.validator';
import { methodListValidator, methodValidator } from '../validators/pf.validator';

// API du back-office (admin-web) : tout est réservé au rôle admin.
const router = Router();
router.use(requireAuth(), requireRole('admin'));

router.get('/stats', admin.stats);
router.get('/indicateurs', indicatorsQueryValidator, validate, admin.indicators);
router.get('/indicateurs/agents', indicatorsQueryValidator, validate, admin.agentsActivity);
router.get(
  '/exports/indicateurs.csv',
  indicatorsQueryValidator,
  validate,
  audit('export.indicateurs'),
  admin.exportIndicators,
);
router.get(
  '/exports/indicateurs-mensuels.csv',
  indicatorsQueryValidator,
  validate,
  audit('export.indicateurs_mensuels'),
  admin.exportMonthly,
);
router.get(
  '/exports/agents.csv',
  indicatorsQueryValidator,
  validate,
  audit('export.agents'),
  admin.exportAgents,
);
// Agrégats au format IHE ADX pour le DHIS2 national (NORMES.md, étape 4).
router.get('/dhis2/configuration', admin.dhis2Status);
router.get('/exports/dhis2.adx', dhis2ExportValidator, validate, audit('export.dhis2'), admin.exportDhis2);
// Liste nominative : chaque export est journalisé.
router.get(
  '/exports/beneficiaires.csv',
  indicatorsQueryValidator,
  validate,
  audit('export.beneficiaires'),
  admin.exportBeneficiaries,
);

router.get('/users', listUsersValidator, validate, admin.listUsers);
router.post('/users', createUserValidator, validate, audit('user.create', 'user'), admin.createUser);
router.get('/relais', admin.listAgents);
router.get('/users/:id', objectIdParam(), validate, audit('user.view', 'user'), admin.getUser);
router.patch(
  '/users/:id',
  objectIdParam(),
  updateUserValidator,
  validate,
  audit('user.update', 'user'),
  admin.updateUser,
);
router.delete('/users/:id', objectIdParam(), validate, audit('user.delete', 'user'), admin.deleteUser);
// Mot de passe oublié : envoie par e-mail un lien pour en choisir un nouveau…
router.post(
  '/users/:id/password-link',
  objectIdParam(),
  validate,
  audit('user.password_link', 'user'),
  admin.sendPasswordLink,
);
// …ou renvoie un mot de passe provisoire, affiché une fois (compte sans e-mail).
router.post(
  '/users/:id/reset-password',
  objectIdParam(),
  validate,
  audit('user.reset_password', 'user'),
  admin.resetPassword,
);

router.get('/alertes', listAlertsValidator, validate, admin.listAlerts);
router.patch(
  '/alertes/:id',
  objectIdParam(),
  updateAlertValidator,
  validate,
  audit('alerte.update', 'alerte'),
  admin.updateAlert,
);

// Messages vocaux des femmes sans agent (ceux des alertes sont dans /alertes).
router.get('/vocaux', voice.adminList);
router.get('/assistant/stats', assistantStatsValidator, validate, assistant.stats);
router.get('/assistant/questions', assistantQuestionsValidator, validate, assistant.questions);
router.get('/assistant/reglages', assistant.reglages);
router.patch(
  '/assistant/reglages/:langue',
  reglageValidator,
  validate,
  audit('assistant.reglages'),
  assistant.updateReglage,
);

// Explications lues par le haut-parleur de chaque écran de l'app, et leurs traductions.
router.get('/guides', tabGuide.adminList);
router.patch(
  '/guides/:onglet/:langue',
  saveGuideValidator,
  validate,
  audit('guide.update'),
  tabGuide.adminSave,
);
router.get('/guides/:onglet/:langue/audio', guideParams, validate, tabGuide.adminAudio);
// Corps = l'enregistrement (5 Mo au plus) : nginx de l'admin doit l'autoriser
// sur cette route (voir admin-web/deploy/nginx-admin.conf).
router.put(
  '/guides/:onglet/:langue/audio',
  guideAudioValidator,
  validate,
  audit('guide.audio'),
  audioBodyUpTo(MAX_GUIDE_AUDIO_BYTES),
  tabGuide.adminSaveAudio,
);
router.delete(
  '/guides/:onglet/:langue/audio',
  guideParams,
  validate,
  audit('guide.audio_suppression'),
  tabGuide.adminDeleteAudio,
);

router.get('/messages', notification.broadcastHistory);
router.post('/messages', broadcastValidator, validate, audit('message.envoi'), notification.broadcast);

router.get('/zones', admin.listZones);
router.post('/zones', zoneValidator(false), validate, audit('zone.create', 'zone'), admin.createZone);
router.patch(
  '/zones/:id',
  objectIdParam(),
  zoneValidator(true),
  validate,
  audit('zone.update', 'zone'),
  admin.updateZone,
);
router.delete('/zones/:id', objectIdParam(), validate, audit('zone.delete', 'zone'), admin.deleteZone);

router.get('/journal', auditListValidator, validate, admin.auditLog);
router.get('/systeme', admin.systemStatus);

/** Monte GET/POST /<path> et GET/PATCH/DELETE /<path>/:id pour un contenu éditable. */
function mountContent<T>(
  path: string,
  service: ContentService<T>,
  validators: { list: RequestHandler[]; body: (partial: boolean) => RequestHandler[] },
): void {
  const handlers = admin.contentHandlers(service);
  router.get(`/${path}`, ...validators.list, validate, handlers.list);
  router.post(
    `/${path}`,
    ...validators.body(false),
    validate,
    audit(`contenu.${path}.create`, path),
    handlers.create,
  );
  router.get(`/${path}/:id`, objectIdParam(), validate, handlers.get);
  router.patch(
    `/${path}/:id`,
    objectIdParam(),
    ...validators.body(true),
    validate,
    audit(`contenu.${path}.update`, path),
    handlers.update,
  );
  router.delete(
    `/${path}/:id`,
    objectIdParam(),
    validate,
    audit(`contenu.${path}.delete`, path),
    handlers.remove,
  );
}

mountContent('conseils', conseilAdmin, { list: conseilListValidator, body: conseilValidator });
mountContent('vaccins', vaccinAdmin, { list: vaccinListValidator, body: vaccinValidator });
mountContent('cpn-etapes', cpnStepAdmin, { list: paginationQuery, body: cpnStepValidator });
mountContent('methodes-pf', methodeAdmin, { list: methodListValidator, body: methodValidator });
mountContent('nutrition', nutritionAdmin, { list: nutritionListValidator, body: nutritionValidator });
mountContent('assistant-faq', faqAdmin, { list: faqListValidator, body: faqValidator });

export default router;
