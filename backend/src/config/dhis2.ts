/**
 * Correspondance entre les indicateurs de la plateforme et le DHIS2 national
 * (NORMES.md, étape 4).
 *
 * À REMPLIR avec les identifiants fournis par le Ministère (DSRSE / service
 * du système d'information sanitaire) : le data set et, pour chaque
 * indicateur, le data element DHIS2 qui lui correspond. Ce ne sont pas des
 * secrets. Les identifiants de connexion à DHIS2, eux, iront dans le .env du
 * VPS, jamais ici.
 *
 * Tant qu'une valeur vaut null, l'indicateur n'est pas exporté. Sans data set,
 * l'export ADX est refusé (503) avec un message explicite.
 *
 * Attention aux définitions : un data element DHIS2 a sa propre définition
 * (souvent celle du registre du centre de santé). Ne relier un indicateur que
 * si les deux définitions sont les mêmes, après accord écrit du Ministère.
 */

/** Schéma des identifiants : 'UID' (11 caractères DHIS2) ou 'CODE'. */
export type Dhis2IdScheme = 'UID' | 'CODE';

export interface Dhis2Element {
  /** Libellé lisible, repris dans l'admin. */
  libelle: string;
  /** Définition côté plateforme, à comparer à celle du data element DHIS2. */
  definition: string;
  /** Identifiant du data element DHIS2 (null = pas encore fourni). */
  dataElement: string | null;
}

export const DHIS2_CONFIG: {
  dataSet: string | null;
  idScheme: Dhis2IdScheme;
  elements: Record<string, Dhis2Element>;
} = {
  dataSet: null,
  idScheme: 'UID',
  elements: {
    'beneficiaires.nouvelles': {
      libelle: 'Nouvelles bénéficiaires inscrites',
      definition: 'Comptes de bénéficiaires créés pendant le mois.',
      dataElement: null,
    },
    'grossesse.suivies': {
      libelle: 'Grossesses suivies',
      definition: 'Grossesses enregistrées et suivies pendant la période.',
      dataElement: null,
    },
    'grossesse.avecCpn1': {
      libelle: 'Grossesses avec CPN1',
      definition: 'Grossesses suivies dont la première consultation prénatale est enregistrée.',
      dataElement: null,
    },
    'grossesse.cpn1Precoce': {
      libelle: 'CPN1 précoces (avant 12 semaines)',
      definition: 'Grossesses suivies dont la CPN1 a eu lieu avant 12 semaines d’aménorrhée.',
      dataElement: null,
    },
    'grossesse.terminees': {
      libelle: 'Grossesses terminées',
      definition: 'Grossesses dont l’accouchement est enregistré pendant la période.',
      dataElement: null,
    },
    'grossesse.cpn4Plus': {
      libelle: 'Grossesses terminées avec 4 CPN ou plus',
      definition: 'Grossesses terminées ayant au moins 4 consultations prénatales enregistrées.',
      dataElement: null,
    },
    'grossesse.visitesCpn': {
      libelle: 'Consultations prénatales effectuées',
      definition: 'Nombre de CPN enregistrées pendant la période.',
      dataElement: null,
    },
    'vaccination.enfants12a23Mois': {
      libelle: 'Enfants de 12 à 23 mois suivis',
      definition: 'Enfants âgés de 12 à 23 mois à la fin de la période.',
      dataElement: null,
    },
    'vaccination.penta3': {
      libelle: 'Enfants de 12 à 23 mois ayant reçu Penta3',
      definition: 'Parmi les enfants de 12 à 23 mois, ceux dont la 3e dose de pentavalent est enregistrée.',
      dataElement: null,
    },
    'vaccination.rr1': {
      libelle: 'Enfants de 12 à 23 mois ayant reçu RR1',
      definition:
        'Parmi les enfants de 12 à 23 mois, ceux dont la 1re dose rougeole-rubéole est enregistrée.',
      dataElement: null,
    },
    'vaccination.completementVaccines': {
      libelle: 'Enfants de 12 à 23 mois complètement vaccinés',
      definition:
        'Parmi les enfants de 12 à 23 mois, ceux qui ont toutes les doses du calendrier jusqu’à 9 mois.',
      dataElement: null,
    },
    'vaccination.mamansTd2Plus': {
      libelle: 'Femmes enceintes ayant reçu Td2 ou plus',
      definition: 'Grossesses suivies dont la mère a au moins 2 doses de Td enregistrées.',
      dataElement: null,
    },
    'vaccination.dosesEnfants': {
      libelle: 'Doses de vaccin administrées aux enfants',
      definition: 'Doses enregistrées pour les enfants pendant la période.',
      dataElement: null,
    },
    'planification.utilisatricesActives': {
      libelle: 'Utilisatrices actives de méthodes de PF',
      definition: 'Femmes ayant une méthode contraceptive en cours pendant la période.',
      dataElement: null,
    },
    'planification.nouvellesUtilisatrices': {
      libelle: 'Nouvelles utilisatrices de PF',
      definition: 'Femmes ayant commencé une méthode contraceptive pendant la période.',
      dataElement: null,
    },
    'alertes.total': {
      libelle: 'Signes de danger signalés',
      definition: 'Alertes envoyées par les femmes pendant la période.',
      dataElement: null,
    },
  },
};
