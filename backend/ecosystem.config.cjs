// Configuration PM2 sur le VPS (voir README.md > Déploiement).
// PM2 garde l'API en vie, la redémarre en cas de crash et au reboot du
// serveur (`pm2 startup` + `pm2 save`), et `pm2 reload` permet un
// redéploiement sans coupure.
module.exports = {
  apps: [
    {
      name: 'lahiyarouwa-api',
      // `current` est un lien vers la dernière release (voir deploy/deploy.sh).
      cwd: '/var/www/api.lahiyarouwadayaro.com/current',
      script: 'dist/server.js',
      // 2 instances en mode cluster : reload sans coupure et un cœur de plus
      // utilisé. Repasser à 1 si le VPS a peu de mémoire (< 1 Go).
      instances: 2,
      exec_mode: 'cluster',
      // Le modèle de l'assistant (chargé dans chaque instance) porte une
      // instance à ~700 Mo : en dessous de ce seuil, PM2 la relancerait en
      // boucle. 2 instances × 1,2 Go maximum tiennent dans les 8 Go du VPS.
      max_memory_restart: '1200M',
      // Le .env (secrets) est lu par dotenv depuis le dossier courant ; il
      // est relié dans chaque release depuis shared/.env par deploy.sh.
      // BACKUP_DIR : lu par l'écran « Système » de l'admin (dernière sauvegarde, disque).
      // ASSISTANT_MODEL_DIR : modèle de l'assistant (~120 Mo), téléchargé une
      // fois puis gardé entre les déploiements.
      env: {
        NODE_ENV: 'production',
        BACKUP_DIR: '/var/www/api.lahiyarouwadayaro.com/shared/backups',
        ASSISTANT_MODEL_DIR: '/var/www/api.lahiyarouwadayaro.com/shared/models',
        // VOICE_DIR : messages vocaux des utilisatrices (données de santé),
        // gardés entre les déploiements.
        VOICE_DIR: '/var/www/api.lahiyarouwadayaro.com/shared/vocaux',
      },
      kill_timeout: 10000,
      time: true,
    },
    {
      // Sauvegarde de la base (src/scripts/backup.ts) chaque nuit à 02:30,
      // heure du serveur. PM2 plutôt que cron : rien à installer en root, et
      // la tâche suit `current` à chaque déploiement (qui la relance aussi,
      // donc une sauvegarde est faite juste après chaque mise en ligne).
      // Statut « stopped » entre deux exécutions : c'est normal.
      name: 'lahiyarouwa-backup',
      cwd: '/var/www/api.lahiyarouwadayaro.com/current',
      script: 'dist/scripts/backup.js',
      exec_mode: 'fork',
      instances: 1,
      cron_restart: '30 2 * * *',
      autorestart: false,
      env: {
        NODE_ENV: 'production',
        BACKUP_DIR: '/var/www/api.lahiyarouwadayaro.com/shared/backups',
        BACKUP_KEEP: '14',
        // Clé publique de la copie chiffrée hors site (pas un secret ; la clé
        // privée reste hors ligne). Le stockage S3 se configure dans shared/.env.
        BACKUP_PUBLIC_KEY_FILE: '/var/www/api.lahiyarouwadayaro.com/shared/backup-public.pem',
      },
      time: true,
    },
    {
      // Notifications de rappel (CPN, vaccins, PF) : chaque matin à 07:00 et
      // à 17:00, heure du serveur. Idempotent : une même notification n'est
      // jamais créée deux fois. L'app les récupère via GET /api/notifications.
      name: 'lahiyarouwa-notifications',
      cwd: '/var/www/api.lahiyarouwadayaro.com/current',
      script: 'dist/scripts/notifications.js',
      exec_mode: 'fork',
      instances: 1,
      cron_restart: '0 7,17 * * *',
      autorestart: false,
      // VOICE_DIR : la même tâche efface les messages vocaux de plus d'un an.
      env: { NODE_ENV: 'production', VOICE_DIR: '/var/www/api.lahiyarouwadayaro.com/shared/vocaux' },
      time: true,
    },
  ],
};
