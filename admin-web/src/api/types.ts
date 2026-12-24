// Formes des réponses de l'API (backend/src/services/*). À garder alignées
// avec le backend : ce fichier est le seul contrat côté admin-web.

export type Role = 'user' | 'relais' | 'admin';
export type AlertStatus = 'nouvelle' | 'en_cours' | 'traitee';

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PublicUser {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  birthDate: string | null;
  role: Role;
  partageRelais: boolean;
  /** Mot de passe provisoire (donné par un admin) à changer à la prochaine connexion. */
  mustChangePassword: boolean;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/** Lien « créer mon mot de passe » envoyé par e-mail (valable 72 h). */
export interface PasswordLink {
  email: string;
  expiresAt: string;
}

/**
 * Réponse de POST /admin/users. Avec un e-mail, la personne reçoit un lien
 * pour choisir son mot de passe (`invitation`) ; sans e-mail, ou si l'envoi a
 * échoué (`invitationFailed`), un mot de passe provisoire, renvoyé seulement ici.
 */
export interface CreatedAccount {
  user: AdminUser;
  invitation?: PasswordLink;
  temporaryPassword?: string;
  invitationFailed?: boolean;
}

/** Réponse de /auth/login pour un admin : un code a été envoyé par e-mail. */
export interface LoginChallenge {
  mfaRequired: true;
  challengeToken: string;
  /** Adresse masquée où le code a été envoyé. */
  email: string;
  expiresAt: string;
  /** Secondes avant de pouvoir redemander un code. */
  resendIn: number;
}

/** Réponse de /auth/login/resend. */
export type ResendResult = Pick<LoginChallenge, 'email' | 'expiresAt' | 'resendIn'>;

export interface AdminUser extends PublicUser {
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  relais: string | null;
  secteur: string | null;
  /** Zone de la liste ; son chemin complet est dans `secteur`. */
  zone: string | null;
}

export type ConsentType = 'inscription' | 'partage' | 'retrait_partage';
export type ConsentMode = 'application' | 'oral' | 'ecrit';

/** Entrée du journal des consentements (jamais réécrit). */
export interface Consent {
  type: ConsentType;
  mode: ConsentMode;
  date: string;
  reference: string | null;
  recueilliPar: { id: string; name: string } | null;
}

export interface AdminUserDetail extends AdminUser {
  inscritPar: { id: string; name: string } | null;
  consentements: Consent[];
  resume: { grossesseEnCours: boolean; enfants: number; vaccinations: number; alertes: number };
}

export interface Agent extends AdminUser {
  beneficiaires: number;
  alertesOuvertes: number;
}

export interface Stats {
  utilisateurs: {
    total: number;
    parRole: Record<Role, number>;
    nouveaux30j: number;
    actifs30j: number;
  };
  grossessesEnCours: number;
  enfants: number;
  vaccinations: number;
  seancesContractions: number;
  alertes: Partial<Record<AlertStatus, number>>;
  planification: { methodesEnCours: number; parMethode: Record<string, number> };
  beneficiairesSansAgent: number;
}

export interface UserRef {
  id: string;
  name: string;
  phone?: string | null;
}

export interface Alert {
  id: string;
  user: UserRef | null;
  relais: UserRef | null;
  signe: string;
  details?: string;
  statut: AlertStatus;
  noteSuivi?: string;
  traiteePar?: UserRef | null;
  traiteeLe?: string;
  /** Message vocal joint par l'utilisatrice. */
  vocal?: { id: string; duree?: number | null; ecouteLe?: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

/** Message vocal d'une utilisatrice (backend/src/services/voice.service.ts). */
export interface VoiceMessage {
  id: string;
  user: (UserRef & { secteur?: string | null }) | null;
  contexte: 'alerte' | 'assistant';
  alerte?: { id: string; signe: string; statut: AlertStatus } | null;
  langue?: 'fr' | 'ha' | 'dje' | null;
  duree?: number | null;
  ecouteLe?: string | null;
  ecoutePar?: { name: string } | null;
  date: string;
}

/** Document de contenu éditable (conseil, vaccin, étape CPN, méthode PF). */
export interface ContentItem {
  id: string;
  [field: string]: unknown;
}

// --- Assistant santé (backend/src/services/assistantReglage.service.ts) ---

export type Langue = 'fr' | 'ha' | 'dje';

/** Écrans de l'app qui ont un haut-parleur « Comment ça marche ? ». */
export type Onglet = 'accueil' | 'cpn' | 'vaccins' | 'contractions' | 'plus' | 'signalement';

/** GET /admin/guides : un écran, ce qu'il montre, le français et ses traductions. */
export interface TabGuideAdmin {
  onglet: Onglet;
  titre: string;
  indications: string;
  francais: string;
  francaisModifie: boolean;
  /** Voix enregistrée en français (sinon la voix de synthèse lit le texte). */
  francaisAudio: GuideAudio | null;
  traductions: Record<
    'ha' | 'dje',
    { texte: string; publie: boolean; audio: GuideAudio | null; updatedAt?: string } | null
  >;
}

/** Enregistrement d'une vraie voix pour un écran (écouté dans l'app à la place du texte). */
export interface GuideAudio {
  duree: number | null;
  taille: number;
  mime: string;
}

export interface TabGuidesAdmin {
  langues: { langue: Langue; libelle: string }[];
  guides: TabGuideAdmin[];
}

/** Personnalisation de l'assistant pour une langue. */
export interface AssistantReglage {
  langue: Langue;
  libelle: string;
  actif: boolean;
  nom: string;
  intro: string;
  messageInconnu: string;
  messageUrgence: string;
  motsDanger: string[];
  /** Voix de synthèse du téléphone (code BCP 47), ou null. */
  voix: string | null;
  /** 0,2 (lent) à 1 (normal). */
  vitesse: number;
  questionsTraduites: number;
  questionsTotal: number;
}

// --- Espace agent communautaire (backend/src/services/relais.service.ts) ---

export type FollowUpType = 'appel' | 'visite' | 'orientation' | 'autre';
export type ReminderType = 'pf' | 'cpn' | 'vaccin';

/** Rappel unifié (PF, CPN, vaccin) d'une bénéficiaire consentante. */
export interface Reminder {
  type: ReminderType;
  titre: string;
  date: string;
  enRetard: boolean;
  ref: string;
}

export interface AgentReminder extends Reminder {
  beneficiaire: { id: string; name: string; phone: string | null };
}

export interface AgentDashboard {
  beneficiaires: number;
  consentantes: number;
  alertesNouvelles: number;
  alertesEnCours: number;
  /** Rappels des 7 prochains jours (et en retard) des bénéficiaires consentantes. */
  rappels: AgentReminder[];
}

export interface PfReminder {
  echeance: string;
  joursRestants: number;
  enRetard: boolean;
  aPrevoir: boolean;
}

export interface BeneficiarySummary {
  id: string;
  name: string;
  phone: string | null;
  secteur: string | null;
  partageRelais: boolean;
  alertesOuvertes: number;
  /** null tant que la bénéficiaire n'a pas autorisé le partage. */
  suivi: {
    grossesse: { semaine: number; termePrevu: string } | null;
    planification: { methode: string; prochainRappel: PfReminder | null } | null;
  } | null;
}

export interface FollowUp {
  id: string;
  type: FollowUpType;
  date: string;
  note?: string;
  orienteVers?: string;
  alerte?: string;
  relais: UserRef | null;
  createdAt: string;
}

export interface BeneficiaryDetail extends BeneficiarySummary {
  alertes: Alert[];
  suivis: FollowUp[];
  rappels: Reminder[] | null;
}

/** POST /relais/beneficiaires : le mot de passe provisoire n'est renvoyé qu'une fois. */
export interface RegisteredBeneficiary {
  beneficiaire: BeneficiarySummary;
  temporaryPassword: string;
}

/** GET /relais/a-relancer : rendez-vous manqués (avec consentement) et alertes ouvertes. */
export interface ToFollowUpItem {
  beneficiaire: { id: string; name: string; phone: string | null; secteur: string | null };
  retards: Reminder[];
  alertesOuvertes: number;
  dernierContact: string | null;
}

// --- Indicateurs (backend/src/services/indicateurs.service.ts) -------------

export interface MonthlyRow {
  mois: string;
  nouvellesBeneficiaires: number;
  visitesCpn: number;
  dosesEnfants: number;
  methodesCommencees: number;
  alertes: number;
  suivisAgents: number;
}

/** Taux en %, null quand le dénominateur est nul. */
export type Rate = number | null;

export interface Indicators {
  periode: { du: string; au: string };
  filtre: { relais: string | null; secteur: string | null };
  beneficiaires: {
    total: number;
    nouvelles: number;
    inscritesParAgent: number;
    avecAgent: number;
    consentantes: number;
    actives: number;
    tauxConsentement: Rate;
  };
  grossesse: {
    suivies: number;
    terminees: number;
    avecCpn1: number;
    tauxCpn1: Rate;
    cpn1Precoce: number;
    tauxCpn1Precoce: Rate;
    cpn4Plus: number;
    tauxCpn4Plus: Rate;
    visitesCpn: number;
  };
  vaccination: {
    enfants12a23Mois: number;
    penta3: number;
    tauxPenta3: Rate;
    rr1: number;
    tauxRr1: Rate;
    completementVaccines: number;
    tauxCompletementVaccines: Rate;
    mamansTd2Plus: number;
    tauxTd2Plus: Rate;
    dosesEnfants: number;
    dosesMamans: number;
  };
  planification: {
    utilisatricesActives: number;
    nouvellesUtilisatrices: number;
    parMethode: Record<string, number>;
    arrets: number;
    raisonsArret: Record<string, number>;
    renouvellementsEnRetard: number;
  };
  alertes: {
    total: number;
    parStatut: Record<string, number>;
    parSigne: Record<string, number>;
    tauxTraitees: Rate;
    delaiMedianHeures: number | null;
  };
  agents: { suivis: Record<string, number> };
  parMois: MonthlyRow[];
}

export interface AgentActivity {
  id: string;
  name: string;
  secteur: string | null;
  actif: boolean;
  derniereConnexion: string | null;
  beneficiaires: number;
  consentantes: number;
  inscrites: number;
  appels: number;
  visites: number;
  orientations: number;
  autresSuivis: number;
  alertesRecues: number;
  alertesTraitees: number;
  delaiMedianHeures: number | null;
}

// --- Supervision (backend/src/services/audit.service.ts, system.service.ts) -

export interface AuditEntry {
  id: string;
  date: string;
  action: string;
  acteur: { id: string; name: string; role: Role } | null;
  cible: { type?: string; id?: string; label?: string } | null;
  details: { champs?: string[]; valeurs?: Record<string, unknown>; filtres?: Record<string, unknown> } | null;
  ip: string | null;
}

export interface SystemStatus {
  date: string;
  version: string | null;
  release: string;
  node: string;
  environnement: string;
  demarreIlYaSecondes: number;
  memoire: { processusOctets: number; systemeLibreOctets: number; systemeTotalOctets: number };
  chargeMoyenne: number[];
  base:
    | { etat: 'hors ligne' }
    | { etat: 'en ligne'; latenceMs: number; collections: number; tailleOctets: number; quotaM0Pourcent: number };
  sauvegardes:
    | { configure: false }
    | { configure: true; erreur: string }
    | {
        configure: true;
        nombre: number;
        derniere: { fichier: string; date: string; tailleOctets: number; ageHeures: number | null } | null;
        enRetard: boolean;
        disqueLibreOctets: number;
        disqueTotalOctets: number;
        horsSite: OffsiteBackupStatus;
      };
  mail: { configure: boolean };
  dernieres24h: { echecsConnexion: number; exports: number };
}

/** Copie chiffrée des sauvegardes hors du VPS (backend/src/services/backup/offsite.ts). */
export type OffsiteBackupStatus =
  | { configure: true; erreurConfiguration: string; enRetard: true }
  | {
      configure: boolean;
      dernierEnvoi: { date: string; objet: string; octets: number; cle: string; ageHeures: number | null } | null;
      dernierEchec: { date: string; erreur: string } | null;
      enRetard: boolean;
    };

// --- Zones (backend/src/services/zone.service.ts) ---------------------------

/** `structure` : centre de santé (feuille de l'arbre, sans compte rattaché). */
export type ZoneType = 'region' | 'departement' | 'commune' | 'quartier' | 'structure';

export interface Zone {
  id: string;
  nom: string;
  type: ZoneType;
  parent: string | null;
  actif: boolean;
  chemin: string;
  niveau: number;
  /** Unité d'organisation du DHIS2 national (UID ou code), null si non reliée. */
  codeDhis2: string | null;
}

export interface AdminZone extends Zone {
  beneficiaires: number;
  agents: number;
}

/** État de la correspondance avec le DHIS2 national (GET /admin/dhis2/configuration). */
export interface Dhis2Status {
  dataSet: string | null;
  idScheme: 'UID' | 'CODE';
  elements: { cle: string; libelle: string; definition: string; dataElement: string | null }[];
  elementsRelies: number;
  zonesAvecCode: number;
  pret: boolean;
  manque: string[];
}
