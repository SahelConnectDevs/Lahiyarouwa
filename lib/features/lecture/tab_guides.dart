/// Explications lues à haute voix par le bouton « Comment ça marche ? » de
/// chaque onglet ([TabGuideButton]). Phrases courtes et simples : elles
/// s'adressent aussi aux femmes qui lisent peu.
///
/// Copie française intégrée, lue hors ligne : les textes à jour et leurs
/// traductions (hausa, zarma) viennent de l'API (`GET /guides`), gérés dans
/// l'admin-web (« Explications des écrans »). Garder ces textes identiques
/// à `GUIDE_TABS` dans `backend/src/services/tabGuide.service.ts`.
abstract final class TabGuides {
  /// Écran → texte, mêmes clés que l'API.
  static const byOnglet = {
    'accueil': accueil,
    'cpn': cpn,
    'vaccins': vaccins,
    'contractions': contractions,
    'plus': plus,
    'signalement': signalement,
  };

  static const accueil =
      'Bienvenue sur l’accueil. '
      'En haut, vous voyez votre semaine de grossesse, la date prévue de '
      'l’accouchement et la taille de votre bébé. '
      'Touchez la carte de l’assistant santé pour poser une question, par '
      'écrit ou avec votre voix. '
      'Les cases Bébé, Maman et Conseils expliquent la croissance de votre '
      'bébé, votre santé, et donnent des conseils pour cette semaine. '
      'Plus bas, vous voyez votre prochaine consultation prénatale, votre '
      'prochain vaccin, vos rappels et les conseils du jour. '
      'La cloche en haut à droite montre vos notifications. '
      'En bas de l’écran, touchez les onglets pour changer de page.';

  static const cpn =
      'Cette page montre vos consultations prénatales, appelées C P N. '
      'Ce sont les visites au centre de santé pendant la grossesse. '
      'Chaque carte est une visite, avec la période où il faut y aller. '
      'Une visite en rouge est en retard : allez au centre de santé dès que '
      'possible. '
      'Touchez une carte pour voir les examens prévus et ce qu’il faut '
      'apporter. Vous pouvez aussi écouter ces explications. '
      'Après la visite, touchez « Marquer comme effectuée ». '
      'L’application vous envoie un rappel avant chaque visite.';

  static const vaccins =
      'Cette page montre vos vaccins pendant la grossesse. '
      'En haut, vous voyez combien de vaccins sont faits et combien restent '
      'à faire. '
      'Dans la liste, chaque vaccin indique s’il est effectué, à venir ou en '
      'retard. '
      'Quand vous avez reçu un vaccin, touchez-le et choisissez la date pour '
      'l’enregistrer. '
      'Gardez toujours votre carnet de santé et apportez-le au centre. '
      'Les vaccins de vos enfants se trouvent dans l’onglet Plus, puis Mes '
      'enfants.';

  static const contractions =
      'Cette page sert à compter vos contractions. '
      'Quand une contraction commence, touchez le grand bouton rose « Commencer '
      'une contraction ». Quand elle se termine, touchez-le encore pour '
      'l’arrêter. Faites la même chose à chaque contraction. '
      'L’application calcule la durée moyenne des contractions et le temps '
      'moyen entre deux contractions. '
      'Si les contractions deviennent fortes, longues et rapprochées, allez au '
      'centre de santé. '
      'Si vous perdez du sang ou de l’eau, si vous avez de la fièvre ou très '
      'mal, touchez « Signaler un signe inquiétant » : votre agent '
      'communautaire est prévenu. Vous pouvez aussi lui envoyer un message '
      'vocal. '
      'Ces mesures ne remplacent pas l’avis d’un professionnel de santé.';

  static const plus =
      'Cette page regroupe tout le reste de l’application. '
      'Dans Mon compte, vous changez vos informations et votre mot de passe, '
      'et vous activez les rappels sur le téléphone. '
      'Dans Mon suivi, vous trouvez l’assistant santé, vos rappels, les '
      'vaccins de vos enfants, la planification familiale et la nutrition. '
      'Dans Santé et assistance, vous trouvez les centres de santé, les '
      'numéros utiles et les signes de danger. '
      'Dans Paramètres, vous choisissez la langue de lecture et l’apparence, '
      'et vous décidez si votre agent communautaire peut voir votre suivi.';

  static const signalement =
      'Cette page sert à prévenir votre agent communautaire quand quelque '
      'chose vous inquiète. '
      'Touchez le signe que vous ressentez. '
      'Vous pouvez ajouter des détails par écrit, ou enregistrer un message '
      'vocal avec le micro. '
      'Puis touchez le bouton pour envoyer. Votre agent vous rappellera. '
      'En cas d’urgence, allez tout de suite au centre de santé le plus '
      'proche.';
}
