/// Chemins des routes exposées par le backend Express, relatifs à
/// [ApiConstants.baseUrl] — un groupe par feature (voir
/// `backend/src/routes/index.ts` pour la liste côté serveur).
class ApiEndpoints {
  ApiEndpoints._();

  static const AuthEndpoints auth = AuthEndpoints();
  static const GrossesseEndpoints grossesse = GrossesseEndpoints();
  static const VaccinationEndpoints vaccination = VaccinationEndpoints();
  static const ConseilEndpoints conseils = ConseilEndpoints();
  static const GuideEndpoints guides = GuideEndpoints();
  static const AlerteEndpoints alertes = AlerteEndpoints();
  static const ContractionEndpoints contractions = ContractionEndpoints();
  static const EnfantEndpoints enfants = EnfantEndpoints();
  static const PlanificationEndpoints planification = PlanificationEndpoints();
  static const RappelEndpoints rappels = RappelEndpoints();
  static const NutritionEndpoints nutrition = NutritionEndpoints();
  static const NotificationEndpoints notifications = NotificationEndpoints();
  static const AssistantEndpoints assistant = AssistantEndpoints();
}

class AuthEndpoints {
  const AuthEndpoints();

  String get login => '/auth/login';
  String get register => '/auth/register';

  /// GET : profil ; PATCH : modifie ; DELETE `{ password }` : supprime le compte.
  String get me => '/auth/me';

  /// POST `{ currentPassword, newPassword }` → nouveau `{ token, user }`.
  String get password => '/auth/me/password';

  /// POST `{ consentement: true }` : accord au traitement des données de santé.
  String get consent => '/auth/me/consentement';

  /// Agent communautaire de l'utilisatrice (`{ name, phone }` ou `null`).
  String get agent => '/auth/me/agent';
}

class GrossesseEndpoints {
  const GrossesseEndpoints();

  /// GET : grossesse en cours (ou `null`) ; PUT `{ ddr }` : crée ou corrige.
  String get current => '/grossesse';
  String get cpn => '/grossesse/cpn';
  String cpnVisit(int numero) => '/grossesse/cpn/$numero';
}

class VaccinationEndpoints {
  const VaccinationEndpoints();

  /// Calendrier personnalisé (vaccins de la maman sans `?enfant=`).
  String get calendrier => '/vaccinations/calendrier';
  String get records => '/vaccinations';
  String record(String id) => '/vaccinations/$id';
}

class ConseilEndpoints {
  const ConseilEndpoints();

  String get list => '/conseils';
}

class GuideEndpoints {
  const GuideEndpoints();

  /// `?langue=` : explications des écrans (haut-parleur « Comment ça marche ? »).
  String get list => '/guides';
}

class AlerteEndpoints {
  const AlerteEndpoints();

  String get list => '/alertes';

  /// POST (corps = audio) : message vocal joint à l'alerte.
  String vocal(String id) => '/alertes/$id/vocal';
}

class ContractionEndpoints {
  const ContractionEndpoints();

  String get sessions => '/contractions';
}

class EnfantEndpoints {
  const EnfantEndpoints();

  /// GET : enfants de l'utilisatrice ; POST : en ajoute un.
  String get list => '/enfants';

  /// GET / PATCH / DELETE d'un enfant.
  String byId(String id) => '/enfants/$id';
}

class PlanificationEndpoints {
  const PlanificationEndpoints();

  /// Catalogue public des méthodes (accessible sans compte).
  String get methodes => '/planification/methodes';

  /// GET : méthode en cours (ou `null`) ; POST : commence ; PATCH : modifie.
  String get maMethode => '/planification/ma-methode';
  String get renouvellement => '/planification/ma-methode/renouvellement';
  String get arret => '/planification/ma-methode/arret';
  String get historique => '/planification/historique';
}

class RappelEndpoints {
  const RappelEndpoints();

  /// Rappels unifiés (PF, CPN, vaccins des enfants), `?horizon=` en jours.
  String get list => '/rappels';
}

class NutritionEndpoints {
  const NutritionEndpoints();

  /// Fiches publiques, filtrables (`?periode=&semaine=&ageMois=`).
  String get list => '/nutrition';

  /// Fiches de la grossesse en cours, de l'allaitement et de chaque enfant.
  String get pourMoi => '/nutrition/pour-moi';
}

class NotificationEndpoints {
  const NotificationEndpoints();

  /// `{ items, nonLues }` : les 50 plus récentes.
  String get list => '/notifications';

  /// POST `{ ids? }` : marque comme lues (toutes sans `ids`).
  String get lues => '/notifications/lues';
}

class AssistantEndpoints {
  const AssistantEndpoints();

  /// POST `{ question }` → réponse validée, suggestions, orientation danger.
  String get question => '/assistant/question';

  /// POST `{ id, utile }` : avis sur une réponse.
  String get avis => '/assistant/avis';

  /// Questions proposées à l'ouverture.
  String get suggestions => '/assistant/suggestions';
  String faq(String id) => '/assistant/faq/$id';

  /// Langues proposées (textes et voix de lecture réglés dans l'admin-web).
  String get langues => '/assistant/langues';

  /// POST (corps = audio) : message vocal pour l'agent.
  String get vocal => '/assistant/vocal';
}
