import { Router } from 'express';

import adminRoutes from './admin.routes';
import alerteRoutes from './alerte.routes';
import assistantRoutes from './assistant.routes';
import authRoutes from './auth.routes';
import conseilRoutes from './conseil.routes';
import guideRoutes from './guide.routes';
import notificationRoutes from './notification.routes';
import nutritionRoutes from './nutrition.routes';
import contractionRoutes from './contraction.routes';
import enfantRoutes from './enfant.routes';
import fhirRoutes from './fhir.routes';
import grossesseRoutes from './grossesse.routes';
import planificationRoutes from './planification.routes';
import rappelRoutes from './rappel.routes';
import relaisRoutes from './relais.routes';
import voiceRoutes from './voice.routes';
import { vaccinationRoutes, vaccinRoutes } from './vaccination.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/grossesse', grossesseRoutes);
router.use('/enfants', enfantRoutes);
router.use('/vaccins', vaccinRoutes);
router.use('/vaccinations', vaccinationRoutes);
router.use('/contractions', contractionRoutes);
router.use('/alertes', alerteRoutes);
router.use('/conseils', conseilRoutes);
router.use('/guides', guideRoutes);
router.use('/nutrition', nutritionRoutes);
router.use('/planification', planificationRoutes);
router.use('/rappels', rappelRoutes);
router.use('/notifications', notificationRoutes);
router.use('/assistant', assistantRoutes);
router.use('/relais', relaisRoutes);
router.use('/vocaux', voiceRoutes);
router.use('/admin', adminRoutes);
// Façade FHIR R4 en lecture seule (normes d'interopérabilité, voir NORMES.md).
router.use('/fhir', fhirRoutes);

// Restent à brancher sur le même modèle (un router dédié, des validators,
// un controller fin, un service) : messages vocaux
// et serveur vocal (SVI).

export default router;
