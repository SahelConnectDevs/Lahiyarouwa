/* eslint-disable no-console -- script en ligne de commande */
import { connectDatabase, disconnectDatabase } from '../config/db';
import { generateReminderNotifications } from '../services/notification.service';
import { purgeOld } from '../services/voice.service';

/**
 * Crée les notifications de rappel du jour (veille, jour J, retard).
 * Lancé chaque matin par l'application PM2 « lahiyarouwa-notifications »
 * (ecosystem.config.cjs) ; idempotent, peut être relancé à la main :
 *   npm run notifications
 */
if (require.main === module) {
  (async () => {
    await connectDatabase();
    const result = await generateReminderNotifications();
    console.log(
      `Rappels : ${result.creees} notification(s) créée(s) pour ${result.utilisatrices} utilisatrice(s).`,
    );
    // Messages vocaux de plus d'un an : effacés (promesse de la politique de confidentialité).
    const purges = await purgeOld();
    if (purges) console.log(`Messages vocaux effacés (plus d'un an) : ${purges}.`);
    await disconnectDatabase();
  })().catch(async (error: unknown) => {
    console.error('Échec de la génération des notifications :', error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
}
