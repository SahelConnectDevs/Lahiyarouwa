# Registre des traitements de données personnelles

Pour la direction de SahelConnect, son référent protection des données et le juriste qui accompagnera les formalités auprès de la HAPDP. Ce registre fait partie de l'étape 9 de [NORMES.md](../NORMES.md).

- **Responsable du traitement** : SahelConnect, éditeur de l'application Lahiyar Ouwa Da Yaro. Contact : contact@lahiyarouwadayaro.com. Référent protection des données : […].
- **Mis à jour le** : 24 décembre 2026, à partir du code (`backend/src/models`, `services`) et de la politique de confidentialité publiée (`website/confidentialite.html`).
- **À faire valider par un juriste.** Le texte de la loi n° 2017-28 modifiée n'a pas pu être consulté pour ce document. Les bases légales reprennent celles de la politique de confidentialité, et les formalités (déclaration ou autorisation) restent à établir avec la HAPDP.
- Les cases `[…]` sont à compléter par l'ONG.

## Vue d'ensemble

| N° | Traitement | Personnes concernées | Données de santé | Conservation |
|---|---|---|---|---|
| 1 | Comptes et connexion | bénéficiaires, agents, administrateurs | non | tant que le compte existe |
| 2 | Suivi de la grossesse | bénéficiaires | **oui** | tant que le compte existe |
| 3 | Suivi des enfants | enfants des bénéficiaires | **oui** | tant que le compte de la mère existe |
| 4 | Planification familiale | bénéficiaires | **oui** | tant que le compte existe |
| 5 | Signalement des signes de danger et messages vocaux | bénéficiaires | **oui** | alertes : compte ; vocaux : 1 an |
| 6 | Accompagnement par un agent communautaire | bénéficiaires, agents | **oui**, avec l'accord de la femme | tant que le compte existe |
| 7 | Rappels et notifications | bénéficiaires, agents | indirectement (dates de RDV) | 90 jours |
| 8 | Assistant santé | personnes non identifiées | possiblement (texte libre) | 1 an |
| 9 | Indicateurs, exports et DHIS2 | bénéficiaires (agrégées), agents | agrégats seulement | fichiers non conservés par l'API |
| 10 | Journal d'audit | agents, administrateurs, bénéficiaires (cible) | non | 2 ans |
| 11 | Sécurité : journaux techniques | toute personne qui utilise le service | non | 14 jours (nginx), 6 mois (API) |
| 12 | Sauvegardes | toutes | **oui** | 14 nuits |
| 13 | Envoi d'e-mails | personnes qui ont un e-mail sur leur compte | non | selon le prestataire |

## Fiches

### 1. Comptes et connexion
- **Finalité** : créer le compte, se connecter, sécuriser l'accès (double authentification des agents et des admins), réinitialiser un mot de passe, fermer un compte inactif.
- **Données** : nom, téléphone, e-mail (facultatif pour une bénéficiaire), date de naissance (facultative), mot de passe haché (bcrypt), rôle, zone ou secteur, date de dernière connexion, préférences (rappels), journal des consentements (`User.consentements` : type, mode, date, agent qui l'a recueilli).
- **Base légale** (politique) : exécution du service demandé.
- **Destinataires** : la personne elle-même ; les administrateurs (identité et rattachement, jamais le suivi de santé).
- **Conservation** :
  - tant que le compte existe ;
  - un compte de bénéficiaire sans connexion depuis 3 ans est prévenu, puis supprimé 30 jours après (`services/inactivity.service.ts`) ;
  - les codes de connexion expirent au bout de 10 minutes, les liens de mot de passe au bout de 30 minutes (72 heures pour une invitation).
- **Mesures** : voir [securite-asvs.md](securite-asvs.md).

### 2. Suivi de la grossesse
- **Finalité** : calculer le terme, afficher le suivi, les CPN, les vaccins de la mère, le compteur de contractions.
- **Données** : date des dernières règles, terme et date prévue d'accouchement, CPN prévues et faites, vaccins (type, dose, date), séances de contractions.
- **Base légale** (politique) : consentement explicite. Depuis le 24/12/2026, il est **enregistré** : case à cocher à l'inscription, écran d'accord pour les comptes plus anciens, accord oral ou écrit recueilli par l'agent lors d'une inscription sur le terrain.
- **Destinataires** : la femme ; son agent, seulement si elle a donné son accord de partage (`partageRelais`).
- **Conservation** : tant que le compte existe ; effacé avec le compte (`deleteUserAndData`).

### 3. Suivi des enfants
- **Finalité** : calendrier de vaccination de l'enfant.
- **Données** : prénom, date de naissance, sexe, poids de naissance, vaccins reçus.
- **Base légale** (politique) : consentement de la mère, en tant que parent.
- **Destinataires** : la mère.
- **Conservation** : effacé avec le compte de la mère.

### 4. Planification familiale
- **Finalité** : suivre la méthode choisie et rappeler les renouvellements.
- **Données** : méthode, date de début, renouvellements, date et raison d'arrêt, heure de rappel.
- **Base légale** (politique) : consentement explicite.
- **Destinataires** : la femme ; son agent avec son accord de partage.
- **Conservation** : effacé avec le compte.
- **Sensibilité** : une méthode de PF divulguée peut exposer la femme à des violences (voir l'[analyse d'impact](analyse-impact.md)).

### 5. Signalement des signes de danger et messages vocaux
- **Finalité** : prévenir l'agent ou l'équipe, qui rappelle la femme et l'oriente vers un centre de santé.
- **Données** : signe signalé, précisions en texte libre, statut et note de suivi de l’alerte, message vocal (enregistrement de la voix).
- **Base légale** (politique) : consentement explicite.
- **Destinataires** : son agent ; l'équipe qui suit les alertes ; les admins écoutent les vocaux des alertes et ceux des femmes sans agent.
- **Conservation** : alertes tant que le compte existe ; vocaux 1 an, puis effacés automatiquement (`voice.service.purgeOld`). Les fichiers audio restent sur le VPS, jamais dans la base Atlas, et ne sont pas sauvegardés.

### 6. Accompagnement par un agent communautaire
- **Finalité** : suivi de proximité, relances des rendez-vous manqués, inscription sur le terrain.
- **Données** : rattachement à l'agent, notes de suivi (appels, visites, orientation), consentements recueillis.
- **Base légale** (politique) : consentement. Le partage du suivi est un accord distinct, que la femme peut retirer à tout moment.
- **Destinataires** : l'agent rattaché uniquement. Un agent ne voit jamais les femmes d'un autre agent.
- **Conservation** : effacé avec le compte. Les notes d'un agent supprimé restent dans le dossier de la femme, sans auteur.

### 7. Rappels et notifications
- **Finalité** : rappels de CPN, de vaccins et de PF ; suivi des alertes ; conseils ; messages de l'équipe ; avertissement avant suppression d'un compte inactif.
- **Données** : titre, texte, écran visé, lu ou non.
- **Base légale** (politique) : consentement, révocable dans l'app (`notificationsActives`).
- **Destinataires** : la personne. Aucun service tiers : l'app interroge l'API, sans Firebase.
- **Conservation** : 90 jours (index TTL).

### 8. Assistant santé
- **Finalité** : proposer une réponse validée à une question ; améliorer la FAQ.
- **Données** : texte de la question, langue, avis « utile ». **Aucun lien avec le compte.**
- **Base légale** (politique) : demande de la personne et intérêt légitime.
- **Destinataires** : les administrateurs qui enrichissent la FAQ. Le modèle de langue tourne sur le VPS : aucune question n'est envoyée à un service d'IA extérieur.
- **Conservation** : 1 an (index TTL).
- **Risque** : une femme peut écrire son nom ou son numéro dans la question. La politique le lui déconseille.

### 9. Indicateurs, exports et DHIS2
- **Finalité** : pilotage du programme et rapportage au Ministère.
- **Données** :
  - agrégats (comptes par zone et par mois), jamais de donnée de santé individuelle ;
  - un export CSV des bénéficiaires contient l'identité et le rattachement seulement ;
  - l'export ADX pour DHIS2 contient des comptes seulement.
- **Base légale** (politique) : intérêt légitime ; statistiques anonymisées.
- **Destinataires** : les administrateurs. Plus tard, le DHIS2 national (transmission non encore en place).
- **Conservation** : les fichiers sont générés à la demande, l'API ne les garde pas. Chaque export est inscrit au journal d'audit. **À encadrer** : que deviennent les CSV téléchargés sur les ordinateurs des admins ?

### 10. Journal d'audit
- **Finalité** : tracer les actions sensibles (comptes, consultations de dossiers par un agent, exports, connexions) pour la sécurité.
- **Données** : auteur, action, cible, noms des champs modifiés (jamais les valeurs de santé), adresse IP.
- **Base légale** (politique) : intérêt légitime (sécurité).
- **Destinataires** : les administrateurs.
- **Conservation** : 2 ans, y compris après la suppression du compte concerné (preuve des accès).

### 11. Journaux techniques
- **Finalité** : sécurité, correction des erreurs.
- **Données** : adresse IP, date, requête, erreurs.
- **Conservation** :
  - nginx : 14 jours ;
  - API (PM2) : 6 mois, par rotation hebdomadaire. Cette rotation est posée par `backend/deploy/setup-vps.sh` et **doit être installée sur le VPS actuel** (NORMES.md, étape 9).

### 12. Sauvegardes
- **Finalité** : restaurer la base après un incident.
- **Données** : toute la base, données de santé comprises (pas les fichiers audio).
- **Conservation** : 14 sauvegardes nocturnes, sur le VPS. Une donnée effacée disparaît donc des sauvegardes au plus tard 14 jours après (la politique annonce 90 jours au maximum).
- **Copie hors du VPS** (prête, pas encore en service) : chaque sauvegarde chiffrée par une clé que seule l'équipe détient (le fournisseur de stockage ne peut pas la lire), effacée après 30 jours par une règle du stockage. Quand le fournisseur sera choisi, l'ajouter au tableau des sous-traitants ci-dessous et à la politique de confidentialité.

### 13. Envoi d'e-mails
- **Finalité** : codes de connexion, liens de mot de passe, invitations, avertissement d'inactivité.
- **Données** : adresse e-mail, nom, contenu du message (pas de donnée de santé).
- **Sous-traitant** : Brevo (relais SMTP).

## Sous-traitants et transferts hors du Niger

| Sous-traitant | Rôle | Données | Pays d'hébergement | Garanties |
|---|---|---|---|---|
| MongoDB Atlas (offre M0) | base de données | toutes, sauf les audios | […] (région du cluster, visible dans Atlas) | […] |
| Hébergeur du VPS | API, fichiers audio, sauvegardes, modèle de l'assistant | toutes | […] | […] |
| Stockage des copies de sauvegarde (à choisir) | copie hors du VPS | toutes, chiffrées (illisibles pour lui) | […] | […] |
| Brevo | envoi des e-mails | e-mail, nom | […] | […] |
| Hostinger | site vitrine (pages statiques, aucune donnée collectée) | journaux d'accès du site | […] | […] |
| Google Play | distribution de l'app | selon Google | — | politique de Google |

**À établir avec le juriste et la HAPDP** : le cadre de ces transferts (pays reconnu, autorisation, clauses contractuelles). La politique de confidentialité (§ 6) le promet sans le détailler.

## Droits des personnes : comment l'équipe y répond aujourd'hui

| Droit | Moyen |
|---|---|
| Rectification | dans l'app (Profil, suivi) ; l'agent ou l'admin pour l'identité |
| Suppression | dans l'app (Confidentialité › Supprimer mon compte), page `/suppression-compte` du site, ou un admin |
| Retrait du consentement au partage | dans l'app (Confidentialité) |
| Accès et portabilité | **pas encore outillé.** Les admins ne voient pas les données de santé, et c'est voulu. Le dossier complet existe au format FHIR (`GET /api/fhir/Patient/<id>/$everything`, lisible avec le jeton de la femme). Il manque un bouton « Télécharger mes données » dans l'app. |
| Réclamation | HAPDP (mentionnée dans la politique) |
