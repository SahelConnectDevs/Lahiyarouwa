# Analyse d'impact sur la protection des données — projet

Pour la direction de SahelConnect, le juriste et, si elle le demande, la HAPDP. Ce document fait partie de l'étape 9 de [NORMES.md](../NORMES.md). Il complète le [registre des traitements](registre-traitements.md), qui décrit les données, les destinataires et les durées.

> **Statut : projet à valider.** Rédigé le 24 décembre 2026 à partir du code. Le texte de la loi n° 2017-28 modifiée n'a pas pu être consulté : il faut vérifier avec un juriste si une analyse d'impact est obligatoire et sous quelle forme. Une telle analyse reste utile de toute façon, parce que le service traite des données de santé de femmes, souvent peu alphabétisées, et de leurs enfants.

## 1. Le traitement en bref

- **Ce que fait le service** :
  - une application mobile de suivi de la grossesse, des enfants (vaccins) et de la planification familiale ;
  - le signalement des signes de danger, et un accompagnement par des agents communautaires ;
  - un back-office web pour l'équipe et des indicateurs agrégés pour le pilotage.
- **Personnes concernées** : femmes enceintes et jeunes mères au Niger, leurs enfants, les agents communautaires, l'équipe.
- **Pourquoi c'est sensible** :
  - données de santé reproductive (grossesse, contraception) ;
  - personnes vulnérables, dont des mineures possibles ;
  - enfants ;
  - voix enregistrée ;
  - téléphones parfois partagés au sein du foyer.

## 2. Nécessité et proportionnalité

| Question | Réponse actuelle |
|---|---|
| Les données sont-elles nécessaires ? | Oui pour le suivi. Pas de GPS, ni de contacts, ni de photos, ni d'identifiant publicitaire. L'e-mail et la date de naissance sont facultatifs. Pas d'identifiant national (étape 7). |
| Le consentement est-il recueilli et prouvé ? | Oui, depuis le 24/12/2026 : case à l'inscription, écran d'accord pour les anciens comptes, accord oral ou écrit noté par l'agent. Tout va dans un journal qui n'est jamais réécrit (`User.consentements`). |
| Le partage avec l'agent est-il un choix ? | Oui, c'est un accord distinct, que la femme peut retirer dans l'app. Sans cet accord, l'agent ne voit que son identité et ses alertes. |
| Les durées de conservation sont-elles limitées ? | Oui, voir le registre. Les comptes inactifs sont supprimés après 3 ans et 30 jours. |
| La personne peut-elle exercer ses droits ? | Rectification et suppression dans l'app. L'accès et la portabilité se font par e-mail, mais ce n'est pas encore outillé (voir § 4). |
| Les statistiques sont-elles anonymes ? | Ce sont des agrégats par zone et par mois. Attention aux petites zones, où un comptage de 1 peut désigner une personne (voir § 3, risque R6). |

## 3. Risques pour les personnes

Gravité et vraisemblance : faible, moyenne, élevée. L'évaluation est à revoir avec l'équipe terrain, qui connaît le contexte.

| N° | Risque | Conséquence pour la femme | Gravité | Vraisemblance | Mesures en place | Mesures à prendre |
|---|---|---|---|---|---|---|
| R1 | Un proche lit l'app sur un téléphone partagé | grossesse ou contraception révélée, violences | élevée | moyenne | session protégée par un mot de passe | verrouillage de l'app par code, et contenu masqué dans les notifications (à étudier avec le terrain) |
| R2 | Compte d'agent ou d'admin compromis | accès aux dossiers de plusieurs femmes | élevée | faible | double authentification par e-mail, sessions de 12 h, journal d'audit, cloisonnement par agent | règle de mot de passe plus forte (securite-asvs.md) |
| R3 | Fuite de la base ou des sauvegardes | divulgation massive | élevée | faible | accès Atlas limité au VPS, HTTPS, sauvegardes sur le VPS ; copie hors VPS **chiffrée** prête (clé privée hors ligne) | mise en service de la copie, test d'intrusion (étape 8) |
| R4 | Un agent consulte des dossiers sans raison | atteinte à la vie privée | moyenne | moyenne | seulement ses bénéficiaires et avec leur accord ; consultations inscrites au journal | revue régulière du journal par un responsable ; charte signée par les agents |
| R5 | Export CSV conservé sur un ordinateur | fuite de la liste des bénéficiaires | moyenne | moyenne | identité seulement, pas de santé ; chaque export journalisé | règle interne : où stocker les exports, quand les effacer |
| R6 | Agrégat d'une très petite zone (DHIS2, indicateurs) | réidentification | moyenne | faible | comptes par zone et par mois seulement | seuil de masquage des petits effectifs, à décider avec le Ministère |
| R7 | Nom ou numéro écrit dans une question à l'assistant | question liée à une personne | faible | moyenne | questions non reliées au compte, effacées après 1 an, avertissement dans la politique | filtre automatique des numéros de téléphone dans les questions |
| R8 | Transfert hors du Niger (Atlas, VPS, Brevo) | données soumises à un autre droit | moyenne | élevée (c'est le cas) | — | établir le cadre avec la HAPDP (registre, sous-traitants) |
| R9 | Message vocal reconnaissable | identification par la voix | moyenne | faible | lien d'écoute signé de 5 min, journalisé ; effacé après 1 an | — |
| R10 | Donnée perdue (panne, erreur) | suivi interrompu | moyenne | faible | sauvegarde chaque nuit, procédure de restauration ; copie hors VPS chiffrée prête | mise en service de la copie, test de récupération trimestriel |
| R11 | Mineure inscrite sans accompagnement | consentement fragile | moyenne | moyenne | la politique invite à l'accompagnement d'un adulte | conduite à tenir à définir pour les agents (consentement d'une mineure) |

## 4. Plan d'action

| Priorité | Action | Qui | Lien |
|---|---|---|---|
| 1 | Établir les formalités HAPDP (déclaration ou autorisation) et le cadre des transferts | direction + juriste | NORMES.md étape 9 |
| 2 | Copie chiffrée des sauvegardes hors VPS : code prêt, choix du fournisseur et mise en service restants | direction (choix du fournisseur) + technique | étape 8 |
| 3 | Installer la rotation des journaux PM2 sur le VPS | technique (root) | registre, fiche 11 |
| 4 | Bouton « Télécharger mes données » dans l'app (accès, portabilité) | technique | registre, droits |
| 5 | Verrouillage de l'app et notifications discrètes (R1) | technique + terrain | — |
| 6 | Charte de confidentialité signée par les agents ; revue du journal d'audit (R4) | direction | procédure d'incident |
| 7 | Règle interne sur les exports (R5) ; seuil de petits effectifs (R6) | direction + Ministère | — |
| 8 | Conduite à tenir pour les mineures (R11) | direction + DSRSE | — |

## 5. Validation

| Rôle | Nom | Date | Avis |
|---|---|---|---|
| Responsable du traitement | […] | | |
| Référent protection des données | […] | | |
| Juriste | […] | | |
