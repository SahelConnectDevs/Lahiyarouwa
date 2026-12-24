# Procédure de gestion des incidents de sécurité

Pour l'équipe technique et la direction de l'ONG. À relire une fois par an, et après chaque incident. Elle fait partie de l'étape 8 de [NORMES.md](../NORMES.md).

> **À compléter avant usage** : les cases `[…]` (noms, téléphones, e-mails). Ne mettez dans ce fichier aucun mot de passe ni aucune clé.

## 1. Qu'est-ce qu'un incident ?

Tout événement qui menace la confidentialité, l'intégrité ou la disponibilité des données ou du service. Par exemple :
- un accès aux données par une personne qui n'en a pas le droit (compte volé, faille, erreur de configuration) ;
- une fuite (export, sauvegarde ou fichier audio envoyé au mauvais endroit, téléphone d'agent perdu) ;
- une modification ou une suppression de données non voulue ;
- une indisponibilité de l'API, de l'admin ou de l'application ;
- un secret exposé (`JWT_SECRET`, mot de passe Atlas, clé SMTP), par exemple publié dans un dépôt ou une conversation.

## 2. Qui prévenir

| Rôle | Personne | Contact |
|---|---|---|
| Responsable de l'incident (décide, coordonne) | […] | […] |
| Responsable technique (VPS, base, déploiement) | […] | […] |
| Direction de l'ONG (communication, autorités) | […] | […] |
| Référent protection des données | […] | […] |

**Toute personne** (agent, admin, développeur) qui constate un incident prévient **immédiatement** le responsable de l'incident, par téléphone. Ensuite, elle confirme par écrit : ce qu'elle a vu, quand et sur quel compte. Elle ne cherche pas à « réparer » seule.

## 3. Délais

| Étape | Délai |
|---|---|
| Premier signalement au responsable | immédiat |
| Confinement (couper l'accès, révoquer) | dans l'heure qui suit, pour un incident confirmé |
| Évaluation : quelles données, combien de personnes | 24 heures |
| Notification à la HAPDP, si des données personnelles sont touchées | **à confirmer avec un juriste** : délai et forme prévus par la loi n° 2017-28 modifiée et par la HAPDP |
| Information des femmes concernées, si le risque pour elles est élevé | dès que possible, dans leur langue (agent, appel, SMS) |
| Rapport écrit et mesures pour éviter que cela recommence | 2 semaines |

## 4. Premiers gestes (confinement)

À faire par le responsable technique, selon le cas :

| Situation | Geste |
|---|---|
| Compte d'agent ou d'admin compromis | Le désactiver dans l'admin (page Utilisateurs) : toutes ses sessions sont fermées aussitôt. Puis lui envoyer un nouveau lien de mot de passe. |
| Téléphone d'agent perdu ou volé | Désactiver le compte de l'agent ou réinitialiser son mot de passe (ferme toutes ses sessions). |
| `JWT_SECRET` exposé | Le remplacer dans le `.env` du VPS, puis redémarrer l'API (`pm2 reload`). Toutes les sessions et tous les liens en cours deviennent invalides, et tout le monde doit se reconnecter. |
| Mot de passe Atlas exposé | Le changer dans Atlas, puis dans le `.env` du VPS, puis redémarrer l'API. Vérifier que l'accès réseau d'Atlas est toujours limité à l'IP du VPS. |
| Clé SMTP (Brevo) exposée | La révoquer dans Brevo, en créer une autre et la mettre dans le `.env`. |
| Faille dans le code | Corriger, tester, déployer. Si ce n'est pas possible tout de suite, couper la route concernée (déployer une version qui la désactive). |
| Données détruites ou altérées | Ne rien écraser. Repérer la dernière sauvegarde saine (`npm run restore -- <fichier>` pour l'inspecter sans rien restaurer), puis décider de la restauration avec le responsable. |

**Conserver les traces** avant de modifier quoi que ce soit :
- le journal d'audit (admin, page Journal) ;
- les journaux PM2 (`pm2 logs`) et nginx (`/var/log/nginx/`) ;
- l'heure de chaque action.

## 5. Évaluer

Répondre par écrit :
1. Quelles données ? Identité, suivi de santé, messages vocaux, secrets ?
2. Combien de personnes, et lesquelles ? Bénéficiaires, agents, enfants ?
3. Depuis quand ? Le journal d'audit garde 2 ans, nginx moins.
4. L'accès a-t-il eu lieu, ou était-il seulement possible ?
5. Quel risque pour les femmes : divulgation d'une grossesse, d'une méthode de PF, de la voix ?

Les données de santé maternelle sont **très sensibles** : divulguées, elles peuvent exposer une femme à des violences. En cas de doute, considérer le risque comme élevé.

## 6. Après l'incident

- Rapport écrit : chronologie, cause, données touchées, gestes faits, notifications faites.
- Mesures pour éviter que cela recommence, à reporter dans [docs/securite-asvs.md](securite-asvs.md) ou [NORMES.md](../NORMES.md).
- Relecture de cette procédure.
