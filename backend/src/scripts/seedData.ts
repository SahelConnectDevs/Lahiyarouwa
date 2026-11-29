/**
 * Contenus de départ : calendrier des CPN (repris de lib/view/cpn_page.dart),
 * calendrier vaccinal et quelques conseils. Insérés par `npm run seed`
 * seulement s'ils n'existent pas encore — ensuite, l'admin-web en est la
 * source de vérité et le seed ne les écrase jamais.
 *
 * Le calendrier vaccinal suit le PEV du Niger à titre indicatif : à faire
 * valider par un professionnel de santé avant la mise en production.
 */

const EXAMENS_CPN = [
  'Mesure de la tension artérielle',
  'Contrôle du poids',
  "Analyse d'urine",
  'Dépistage : syphilis, VIH, hépatite B',
  'Supplément en fer et acide folique',
  'Conseil nutritionnel',
];
const A_APPORTER = ['Carnet de santé', "Résultats d'analyses précédentes, si disponibles"];

export const CPN_STEPS = [
  { numero: 1, titre: 'CPN 1', periode: 'Avant 12 semaines', semaineDebut: 0, semaineFin: 12 },
  { numero: 2, titre: 'CPN 2', periode: '14 – 20 semaines', semaineDebut: 14, semaineFin: 20 },
  { numero: 3, titre: 'CPN 3', periode: '24 – 28 semaines', semaineDebut: 24, semaineFin: 28 },
  { numero: 4, titre: 'CPN 4', periode: '28 – 32 semaines', semaineDebut: 28, semaineFin: 32 },
  { numero: 5, titre: 'CPN 5', periode: '32 – 36 semaines', semaineDebut: 32, semaineFin: 36 },
  { numero: 6, titre: 'CPN 6', periode: '36 – 38 semaines', semaineDebut: 36, semaineFin: 38 },
  { numero: 7, titre: 'CPN 7', periode: '38 – 40 semaines', semaineDebut: 38, semaineFin: 40 },
  { numero: 8, titre: 'Consultation post-natale', periode: "Après l'accouchement" },
].map((step) => ({ ...step, examens: EXAMENS_CPN, aApporter: A_APPORTER }));

export const VACCINES = [
  // Maman : vaccin antitétanique (Td), 5 doses sur plusieurs années.
  {
    code: 'td-1',
    nom: 'Vaccin antitétanique (Td)',
    cible: 'maman',
    dose: 'Dose 1',
    moment: 'Dès le premier contact pendant la grossesse',
    ordre: 1,
  },
  {
    code: 'td-2',
    nom: 'Vaccin antitétanique (Td)',
    cible: 'maman',
    dose: 'Dose 2',
    moment: 'Au moins 4 semaines après la dose 1',
    ordre: 2,
  },
  {
    code: 'td-3',
    nom: 'Vaccin antitétanique (Td)',
    cible: 'maman',
    dose: 'Dose 3',
    moment: 'Au moins 6 mois après la dose 2',
    ordre: 3,
  },
  {
    code: 'td-4',
    nom: 'Vaccin antitétanique (Td)',
    cible: 'maman',
    dose: 'Dose 4',
    moment: 'Au moins 1 an après la dose 3',
    ordre: 4,
  },
  {
    code: 'td-5',
    nom: 'Vaccin antitétanique (Td)',
    cible: 'maman',
    dose: 'Dose 5',
    moment: 'Au moins 1 an après la dose 4',
    ordre: 5,
  },
  // Enfant : PEV.
  {
    code: 'bcg',
    nom: 'BCG (tuberculose)',
    cible: 'enfant',
    moment: 'À la naissance',
    ageSemaines: 0,
    ordre: 10,
  },
  {
    code: 'vpo-0',
    nom: 'Polio oral (VPO)',
    cible: 'enfant',
    dose: 'Dose 0',
    moment: 'À la naissance',
    ageSemaines: 0,
    ordre: 11,
  },
  {
    code: 'hepb-0',
    nom: 'Hépatite B',
    cible: 'enfant',
    dose: 'Naissance',
    moment: 'À la naissance',
    ageSemaines: 0,
    ordre: 12,
  },
  {
    code: 'penta-1',
    nom: 'Pentavalent',
    cible: 'enfant',
    dose: 'Dose 1',
    moment: '6 semaines',
    ageSemaines: 6,
    ordre: 20,
  },
  {
    code: 'vpo-1',
    nom: 'Polio oral (VPO)',
    cible: 'enfant',
    dose: 'Dose 1',
    moment: '6 semaines',
    ageSemaines: 6,
    ordre: 21,
  },
  {
    code: 'pcv-1',
    nom: 'Pneumocoque (PCV)',
    cible: 'enfant',
    dose: 'Dose 1',
    moment: '6 semaines',
    ageSemaines: 6,
    ordre: 22,
  },
  {
    code: 'rota-1',
    nom: 'Rotavirus',
    cible: 'enfant',
    dose: 'Dose 1',
    moment: '6 semaines',
    ageSemaines: 6,
    ordre: 23,
  },
  {
    code: 'penta-2',
    nom: 'Pentavalent',
    cible: 'enfant',
    dose: 'Dose 2',
    moment: '10 semaines',
    ageSemaines: 10,
    ordre: 30,
  },
  {
    code: 'vpo-2',
    nom: 'Polio oral (VPO)',
    cible: 'enfant',
    dose: 'Dose 2',
    moment: '10 semaines',
    ageSemaines: 10,
    ordre: 31,
  },
  {
    code: 'pcv-2',
    nom: 'Pneumocoque (PCV)',
    cible: 'enfant',
    dose: 'Dose 2',
    moment: '10 semaines',
    ageSemaines: 10,
    ordre: 32,
  },
  {
    code: 'rota-2',
    nom: 'Rotavirus',
    cible: 'enfant',
    dose: 'Dose 2',
    moment: '10 semaines',
    ageSemaines: 10,
    ordre: 33,
  },
  {
    code: 'penta-3',
    nom: 'Pentavalent',
    cible: 'enfant',
    dose: 'Dose 3',
    moment: '14 semaines',
    ageSemaines: 14,
    ordre: 40,
  },
  {
    code: 'vpo-3',
    nom: 'Polio oral (VPO)',
    cible: 'enfant',
    dose: 'Dose 3',
    moment: '14 semaines',
    ageSemaines: 14,
    ordre: 41,
  },
  {
    code: 'pcv-3',
    nom: 'Pneumocoque (PCV)',
    cible: 'enfant',
    dose: 'Dose 3',
    moment: '14 semaines',
    ageSemaines: 14,
    ordre: 42,
  },
  {
    code: 'rota-3',
    nom: 'Rotavirus',
    cible: 'enfant',
    dose: 'Dose 3',
    moment: '14 semaines',
    ageSemaines: 14,
    ordre: 43,
  },
  {
    code: 'vpi',
    nom: 'Polio injectable (VPI)',
    cible: 'enfant',
    moment: '14 semaines',
    ageSemaines: 14,
    ordre: 44,
  },
  {
    code: 'rr-1',
    nom: 'Rougeole-Rubéole (RR)',
    cible: 'enfant',
    dose: 'Dose 1',
    moment: '9 mois',
    ageSemaines: 39,
    ordre: 50,
  },
  { code: 'vaa', nom: 'Fièvre jaune (VAA)', cible: 'enfant', moment: '9 mois', ageSemaines: 39, ordre: 51 },
  {
    code: 'mena',
    nom: 'Méningite A (MenAfriVac)',
    cible: 'enfant',
    moment: '9 mois',
    ageSemaines: 39,
    ordre: 52,
  },
  {
    code: 'rr-2',
    nom: 'Rougeole-Rubéole (RR)',
    cible: 'enfant',
    dose: 'Dose 2',
    moment: '15 mois',
    ageSemaines: 65,
    ordre: 60,
  },
] as const;

export const CONSEILS = [
  {
    titre: 'Buvez suffisamment',
    contenu: "Buvez au moins 8 verres d'eau potable par jour, davantage pendant les fortes chaleurs.",
    categorie: 'grossesse',
    icone: 'water_drop',
    ordre: 1,
    publie: true,
  },
  {
    titre: 'Mangez varié',
    contenu:
      'Privilégiez les légumes à feuilles, les haricots, le poisson, les œufs et les fruits : ils apportent le fer et les vitamines dont votre bébé a besoin.',
    categorie: 'nutrition',
    icone: 'restaurant',
    ordre: 2,
    publie: true,
  },
  {
    titre: 'Dormez sous moustiquaire',
    contenu:
      "Le paludisme est dangereux pendant la grossesse. Dormez chaque nuit sous une moustiquaire imprégnée d'insecticide.",
    categorie: 'grossesse',
    icone: 'bed',
    ordre: 3,
    publie: true,
  },
  {
    titre: 'Allaitement exclusif',
    contenu:
      "Donnez uniquement le sein à votre bébé pendant ses 6 premiers mois, sans eau ni autre aliment. Mettez-le au sein dans l'heure qui suit la naissance.",
    categorie: 'bebe',
    icone: 'child_care',
    ordre: 4,
    publie: true,
  },
] as const;

/**
 * Méthodes de planification familiale proposées au Niger (mêmes contenus que
 * la section « Méthodes » du site). Informations générales inspirées des
 * recommandations de l'OMS : à faire valider par les professionnels de santé
 * du projet avant la mise en production.
 */
export const PF_METHODS = [
  {
    code: 'implant',
    nom: 'Implant',
    categorie: 'longue',
    hormonale: true,
    efficacite: 'tres_efficace',
    resume: 'Petit bâtonnet placé sous la peau du bras',
    dureeProtection: '3 à 5 ans selon le modèle',
    avantages: [
      'Rien à penser au quotidien',
      'Retrait possible à tout moment, avec un retour rapide de la fertilité',
      "Compatible avec l'allaitement",
    ],
    effetsSecondaires: [
      'Règles irrégulières, plus rares ou absentes',
      'Maux de tête',
      'Légère douleur au point de pose',
    ],
    rappel: { mode: 'echeance', dureeJours: 1825, avanceJours: 30 },
    ordre: 1,
  },
  {
    code: 'diu-cuivre',
    nom: 'DIU au cuivre',
    categorie: 'longue',
    hormonale: false,
    efficacite: 'tres_efficace',
    resume: "Petit dispositif placé dans l'utérus",
    dureeProtection: "Jusqu'à 10 ans et plus",
    avantages: [
      'Sans hormones',
      'Très longue durée, retrait possible à tout moment',
      "Compatible avec l'allaitement",
    ],
    effetsSecondaires: [
      'Règles plus abondantes ou plus douloureuses, surtout les premiers mois',
      'Crampes après la pose',
    ],
    rappel: { mode: 'echeance', dureeJours: 3650, avanceJours: 30 },
    ordre: 2,
  },
  {
    code: 'injectable',
    nom: 'Injectable',
    categorie: 'courte',
    hormonale: true,
    efficacite: 'efficace',
    resume: 'Une injection tous les 3 mois, au centre ou en auto-injection après formation',
    dureeProtection: '3 mois par injection',
    avantages: [
      'Discrète : rien à garder chez soi',
      'Quatre rendez-vous par an seulement',
      "Compatible avec l'allaitement",
    ],
    effetsSecondaires: [
      'Règles irrégulières ou absentes',
      'Prise de poids possible',
      "Retour de la fertilité parfois retardé de quelques mois après l'arrêt",
    ],
    rappel: { mode: 'intervalle', intervalleJours: 91, avanceJours: 7 },
    ordre: 3,
  },
  {
    code: 'pilule',
    nom: 'Pilule',
    categorie: 'courte',
    hormonale: true,
    efficacite: 'efficace',
    resume: 'Un comprimé chaque jour, à heure régulière',
    dureeProtection: 'Tant que la pilule est prise chaque jour',
    avantages: [
      'Arrêt possible à tout moment, avec un retour rapide de la fertilité',
      'Règles souvent plus régulières',
      "Une pilule adaptée existe pendant l'allaitement",
    ],
    effetsSecondaires: [
      'Petits saignements entre les règles les premiers mois',
      'Nausées, maux de tête, seins sensibles',
    ],
    rappel: { mode: 'quotidien', intervalleJours: 28, avanceJours: 3 },
    ordre: 4,
  },
  {
    code: 'preservatif',
    nom: 'Préservatif',
    categorie: 'courte',
    hormonale: false,
    efficacite: 'depend_usage',
    resume: 'Masculin ou féminin, à chaque rapport',
    dureeProtection: 'À chaque rapport',
    avantages: [
      'Seule méthode qui protège aussi des IST et du VIH',
      'Sans hormones, sans consultation',
      'Implique le partenaire',
    ],
    effetsSecondaires: ['Très rares : irritation ou allergie au latex'],
    rappel: { mode: 'aucun' },
    ordre: 5,
  },
  {
    code: 'mama',
    nom: 'Allaitement (MAMA)',
    categorie: 'courte',
    hormonale: false,
    efficacite: 'efficace',
    resume: "Méthode de l'allaitement maternel et de l'aménorrhée",
    dureeProtection: "Jusqu'aux 6 mois du bébé, sous 3 conditions",
    avantages: ['Gratuite et naturelle', 'Bonne pour la santé du bébé'],
    conditions: [
      'Allaitement exclusif, jour et nuit',
      'Pas de retour des règles',
      'Bébé de moins de 6 mois : au-delà, il faut passer à une autre méthode',
    ],
    // dateDebut = naissance du bébé : la protection s'arrête à 6 mois.
    rappel: { mode: 'echeance', dureeJours: 183, avanceJours: 14 },
    ordre: 6,
  },
  {
    code: 'collier-du-cycle',
    nom: 'Collier du cycle',
    categorie: 'courte',
    hormonale: false,
    efficacite: 'depend_usage',
    resume: 'Méthode des jours fixes, pour les cycles réguliers de 26 à 32 jours',
    dureeProtection: 'À chaque cycle',
    avantages: [
      'Sans hormones ni effets secondaires',
      'Aide à mieux connaître son cycle',
      'Implique le couple',
    ],
    conditions: [
      'Pas de rapport non protégé du 8e au 19e jour du cycle',
      'Ne convient pas si les cycles sont irréguliers',
    ],
    rappel: { mode: 'aucun' },
    ordre: 7,
  },
  {
    code: 'contraception-urgence',
    nom: "Contraception d'urgence",
    categorie: 'urgence',
    hormonale: true,
    efficacite: 'efficace',
    resume: 'Pilule à prendre le plus tôt possible après un rapport non protégé',
    dureeProtection: 'Au plus tard dans les 3 à 5 jours selon le type',
    avantages: ['Ne remplace pas une méthode régulière', "Ne provoque pas d'avortement"],
    effetsSecondaires: ['Nausées, fatigue', 'Règles un peu en avance ou en retard'],
    rappel: { mode: 'aucun' },
    ordre: 8,
  },
] as const;

/**
 * Fiches nutrition de départ (recommandations générales OMS/UNICEF, aliments
 * courants au Niger). À faire relire par un nutritionniste avant diffusion
 * large ; l'admin-web peut ensuite les modifier ou les dépublier.
 */
export const NUTRITION_FICHES = [
  {
    code: 'grossesse-manger-varie',
    titre: 'Enceinte : mangez varié et un repas de plus',
    contenu:
      'Pendant la grossesse, ajoutez un petit repas ou une collation par jour. Chaque jour, essayez de manger une céréale, une légumineuse, un légume à feuilles, un fruit et, si possible, un aliment d’origine animale.',
    periode: 'grossesse',
    aliments: [
      'Mil, sorgho, riz',
      'Niébé, arachide',
      'Feuilles de moringa, d’oseille',
      'Poisson séché, œufs, lait caillé',
      'Mangue, goyave, pastèque',
    ],
    aEviter: ['Alcool', 'Viande, poisson ou œufs mal cuits', 'Lait non bouilli', 'Eau non traitée'],
    icone: 'restaurant',
    ordre: 1,
    publie: true,
  },
  {
    code: 'grossesse-fer-acide-folique',
    titre: 'Fer et acide folique tous les jours',
    contenu:
      'Prenez chaque jour les comprimés de fer et d’acide folique donnés à la CPN, jusqu’à la fin de la grossesse. Ils évitent l’anémie qui fatigue la maman et met le bébé en danger. Le thé et le café gênent l’absorption du fer : prenez-les loin des repas.',
    periode: 'grossesse',
    aliments: [
      'Feuilles vertes (moringa, oseille, épinards)',
      'Foie, viande rouge',
      'Haricots, niébé',
      'Orange, citron, goyave (aident à absorber le fer)',
    ],
    aEviter: ['Thé ou café pendant les repas'],
    icone: 'medication',
    ordre: 2,
    publie: true,
  },
  {
    code: 'allaitement-maman',
    titre: 'Maman qui allaite : mangez et buvez plus',
    contenu:
      'L’allaitement demande de l’énergie : mangez un repas de plus par jour et buvez de l’eau potable à chaque tétée. Continuez une alimentation variée ; demandez à la CPN ou au centre de santé si vous devez prendre des suppléments.',
    periode: 'allaitement',
    aliments: [
      'Bouillie de mil enrichie à l’arachide',
      'Niébé, poisson, œufs',
      'Légumes à feuilles',
      'Eau potable en abondance',
    ],
    aEviter: ['Alcool', 'Médicaments sans avis d’un agent de santé'],
    icone: 'local_drink',
    ordre: 1,
    publie: true,
  },
  {
    code: 'enfant-0-6-mois',
    titre: '0 à 6 mois : uniquement le lait maternel',
    contenu:
      'Mettez le bébé au sein dans l’heure qui suit la naissance, puis à la demande, jour et nuit. Jusqu’à 6 mois, le lait maternel suffit : pas d’eau, de tisane ni de bouillie, même quand il fait chaud.',
    periode: 'enfant',
    ageMinMois: 0,
    ageMaxMois: 5,
    aliments: ['Lait maternel uniquement, à la demande'],
    aEviter: ['Eau, tisanes, jus', 'Bouillie ou autre aliment avant 6 mois', 'Biberon'],
    icone: 'child_care',
    ordre: 1,
    publie: true,
  },
  {
    code: 'enfant-6-8-mois',
    titre: '6 à 8 mois : premières bouillies enrichies',
    contenu:
      'À 6 mois, continuez le sein et commencez une bouillie épaisse 2 à 3 fois par jour. Enrichissez-la : pâte d’arachide, farine de niébé, œuf écrasé, poisson émietté. Lavez-vous les mains et utilisez une cuillère et un bol propres.',
    periode: 'enfant',
    ageMinMois: 6,
    ageMaxMois: 8,
    aliments: [
      'Bouillie épaisse de mil ou de riz',
      'Pâte d’arachide, farine de niébé',
      'Œuf écrasé, poisson émietté',
      'Purée de patate douce, de courge',
    ],
    aEviter: ['Bouillie trop liquide', 'Sucre et bonbons'],
    icone: 'restaurant',
    ordre: 2,
    publie: true,
  },
  {
    code: 'enfant-9-11-mois',
    titre: '9 à 11 mois : 3 à 4 petits repas',
    contenu:
      'Continuez le sein et donnez 3 à 4 repas par jour, écrasés ou en petits morceaux, plus une collation. Ajoutez chaque jour un aliment d’origine animale et un fruit ou légume.',
    periode: 'enfant',
    ageMinMois: 9,
    ageMaxMois: 11,
    aliments: [
      'Plat familial écrasé',
      'Œufs, poisson, viande hachée',
      'Fruits mûrs (mangue, banane, papaye)',
    ],
    aEviter: ['Thé (gêne l’absorption du fer)', 'Boissons sucrées'],
    icone: 'restaurant',
    ordre: 3,
    publie: true,
  },
  {
    code: 'enfant-12-23-mois',
    titre: '12 à 23 mois : le plat familial, et le sein jusqu’à 2 ans',
    contenu:
      'L’enfant mange le plat familial 3 à 4 fois par jour dans sa propre assiette, plus 1 à 2 collations. Aidez-le et encouragez-le à manger. Continuez l’allaitement jusqu’à 2 ans ou plus.',
    periode: 'enfant',
    ageMinMois: 12,
    ageMaxMois: 23,
    aliments: ['Plat familial varié', 'Lait, lait caillé', 'Arachide, niébé', 'Fruits et légumes de saison'],
    aEviter: ['Thé et café', 'Boissons sucrées, bonbons'],
    icone: 'restaurant',
    ordre: 4,
    publie: true,
  },
  {
    code: 'enfant-2-5-ans',
    titre: '2 à 5 ans : 3 repas et 2 collations',
    contenu:
      'Donnez 3 repas variés et 2 collations par jour. Lavez les mains de l’enfant au savon avant de manger. Si l’enfant maigrit, a les pieds gonflés ou refuse de manger, consultez rapidement le centre de santé.',
    periode: 'enfant',
    ageMinMois: 24,
    ageMaxMois: 60,
    aliments: ['Céréales et légumineuses', 'Poisson, œufs, viande', 'Fruits et légumes de saison'],
    aEviter: ['Grignotage sucré', 'Eau non traitée'],
    icone: 'restaurant',
    ordre: 5,
    publie: true,
  },
];

/**
 * Questions-réponses de départ de l'assistant santé. Recommandations
 * générales, alignées sur les autres contenus de l'app ; `valideePar` est vide
 * tant qu'un professionnel de santé ne les a pas relues (affiché « À valider »
 * dans l'admin-web). L'admin peut les modifier, en ajouter ou les dépublier.
 */
export const FAQ_ENTRIES = [
  {
    code: 'cpn-combien',
    question: 'Combien de consultations prénatales (CPN) faut-il faire ?',
    variantes: [
      'Combien de fois aller au centre pendant la grossesse ?',
      'Quand faire les CPN ?',
      'Combien de visites prénatales ?',
    ],
    reponse:
      'Il est recommandé de faire au moins 4 consultations prénatales, et idéalement 8 contacts avec un agent de santé. La première dès que vous savez que vous êtes enceinte, si possible avant 12 semaines. Votre calendrier personnalisé est dans l’onglet « CPN ».',
    categorie: 'grossesse',
    ordre: 1,
  },
  {
    code: 'cpn-apporter',
    question: 'Que dois-je apporter à la consultation prénatale ?',
    variantes: ['Quoi prendre pour aller à la CPN ?', 'Quels papiers pour la consultation ?'],
    reponse:
      'Apportez votre carnet de santé, les résultats d’analyses précédentes si vous en avez, et vos médicaments en cours. Notez à l’avance les questions que vous voulez poser.',
    categorie: 'grossesse',
    ordre: 2,
  },
  {
    code: 'fer-acide-folique',
    question: 'Pourquoi prendre le fer et l’acide folique pendant la grossesse ?',
    variantes: [
      'Les comprimés de fer servent à quoi ?',
      'Dois-je prendre les comprimés de la CPN tous les jours ?',
      'Le fer me donne des nausées, que faire ?',
    ],
    reponse:
      'Le fer et l’acide folique évitent l’anémie, qui fatigue la maman et met le bébé en danger, et protègent le développement du bébé. Prenez-les chaque jour jusqu’à la fin de la grossesse. S’ils vous gênent, prenez-les au coucher et parlez-en à la CPN : n’arrêtez pas sans avis.',
    categorie: 'grossesse',
    ordre: 3,
  },
  {
    code: 'grossesse-manger',
    question: 'Que dois-je manger pendant la grossesse ?',
    variantes: [
      'Quelle alimentation quand on est enceinte ?',
      'Quels aliments sont bons pour le bébé ?',
      'Que faut-il éviter de manger enceinte ?',
    ],
    reponse:
      'Ajoutez un petit repas par jour et mangez varié : céréales (mil, sorgho), légumineuses (niébé, arachide), légumes à feuilles (moringa), fruits, et si possible poisson, œufs ou lait. Évitez l’alcool, la viande ou les œufs mal cuits, le lait non bouilli et l’eau non traitée. Voir aussi l’écran « Nutrition ».',
    categorie: 'nutrition',
    ordre: 4,
  },
  {
    code: 'signes-danger-grossesse',
    question: 'Quels sont les signes de danger pendant la grossesse ?',
    variantes: ['Quand faut-il aller vite au centre de santé ?', 'Quels symptômes sont graves enceinte ?'],
    reponse:
      'Allez immédiatement au centre de santé en cas de : saignement, forte fièvre, maux de tête violents, vision trouble, convulsions, douleur forte au ventre, perte d’eau, gonflement du visage et des mains, ou si le bébé bouge moins. Vous pouvez aussi signaler le signe dans l’application pour que votre agent vous contacte.',
    categorie: 'grossesse',
    ordre: 5,
  },
  {
    code: 'mouvements-bebe',
    question: 'À partir de quand sent-on le bébé bouger ?',
    variantes: [
      'Quand le bébé commence à bouger dans le ventre ?',
      'Je ne sens pas encore mon bébé bouger, est-ce normal ?',
    ],
    reponse:
      'On sent en général les premiers mouvements entre 18 et 22 semaines (un peu plus tôt après une première grossesse). Ensuite, le bébé doit bouger chaque jour. S’il bouge beaucoup moins ou plus du tout, allez au centre de santé sans attendre.',
    categorie: 'grossesse',
    ordre: 6,
  },
  {
    code: 'accouchement-signes',
    question: 'Comment savoir que l’accouchement commence ?',
    variantes: [
      'Quels sont les signes du travail ?',
      'Quand partir à la maternité ?',
      'Comment reconnaître les contractions ?',
      'Comment savoir que le travail a commencé ?',
    ],
    reponse:
      'Le travail commence quand les contractions deviennent régulières, de plus en plus rapprochées et fortes (par exemple toutes les 5 minutes pendant une heure), ou si vous perdez les eaux. Partez alors à la maternité. Le minuteur de l’onglet « Contraction » vous aide à les mesurer. Préparez à l’avance le transport et le carnet de santé.',
    categorie: 'accouchement',
    ordre: 7,
  },
  {
    code: 'accouchement-centre',
    question: 'Pourquoi accoucher dans un centre de santé ?',
    variantes: ['Peut-on accoucher à la maison ?', 'Est-ce obligatoire d’aller à la maternité ?'],
    reponse:
      'Accoucher avec un personnel qualifié permet d’agir vite en cas de complication (hémorragie, bébé qui ne respire pas bien), qui peut survenir même quand tout allait bien. C’est la meilleure protection pour vous et votre bébé.',
    categorie: 'accouchement',
    ordre: 8,
  },
  {
    code: 'allaitement-exclusif',
    question: 'Jusqu’à quel âge donner uniquement le sein ?',
    variantes: [
      'Mon bébé a-t-il besoin d’eau ?',
      'Quand commencer à donner autre chose que le lait maternel ?',
      'Allaitement exclusif combien de temps ?',
    ],
    reponse:
      'Donnez uniquement le lait maternel jusqu’à 6 mois, sans eau ni tisane ni bouillie, même quand il fait chaud : le lait maternel suffit. Mettez le bébé au sein dans l’heure qui suit la naissance puis à la demande, jour et nuit. Continuez l’allaitement jusqu’à 2 ans ou plus.',
    categorie: 'bebe',
    ordre: 9,
  },
  {
    code: 'diversification',
    question: 'Quand et comment commencer la bouillie ?',
    variantes: ['Que donner à manger à un bébé de 6 mois ?', 'Comment préparer la bouillie de bébé ?'],
    reponse:
      'À 6 mois, continuez le sein et commencez une bouillie épaisse 2 à 3 fois par jour, enrichie avec de la pâte d’arachide, de la farine de niébé, un œuf écrasé ou du poisson émietté. Lavez-vous les mains et utilisez un bol propre. Les fiches de l’écran « Nutrition » vous guident selon l’âge.',
    categorie: 'nutrition',
    ordre: 10,
  },
  {
    code: 'vaccins-bebe',
    question: 'Quels vaccins mon bébé doit-il recevoir ?',
    variantes: [
      'Quand vacciner mon enfant ?',
      'Calendrier des vaccins du bébé',
      'Quel vaccin à la naissance ?',
    ],
    reponse:
      'Le bébé reçoit des vaccins dès la naissance (BCG, polio, hépatite B), puis à 6, 10 et 14 semaines, à 9 mois et au-delà, selon le calendrier du Programme élargi de vaccination. Ajoutez votre enfant dans « Mes enfants » : l’application calcule ses dates et vous rappelle chaque vaccin.',
    categorie: 'vaccination',
    ordre: 11,
  },
  {
    code: 'vaccin-fievre',
    question: 'Mon bébé a un peu de fièvre après le vaccin, est-ce normal ?',
    variantes: ['Effets du vaccin chez le bébé', 'Le bébé pleure après la vaccination'],
    reponse:
      'Une petite fièvre, des pleurs ou une rougeur à l’endroit de l’injection pendant 1 à 2 jours sont fréquents et sans gravité. Continuez à allaiter souvent. Consultez si la fièvre est forte, dure plus de 2 jours, ou si le bébé ne tète plus ou a des convulsions.',
    categorie: 'vaccination',
    ordre: 12,
  },
  {
    code: 'vaccin-retard',
    question: 'Que faire si mon enfant a manqué un vaccin ?',
    variantes: [
      'Vaccin en retard, est-ce trop tard ?',
      'J’ai oublié le rendez-vous de vaccination',
      'Mon enfant a raté un vaccin',
      'Le bébé n’a pas reçu son vaccin à la date prévue',
    ],
    reponse:
      'Il n’est pas trop tard : allez au centre de santé dès que possible avec le carnet, l’agent reprendra le calendrier là où il s’est arrêté. Il n’est pas nécessaire de tout recommencer.',
    categorie: 'vaccination',
    ordre: 13,
  },
  {
    code: 'pf-apres-accouchement',
    question: 'Quand reprendre une méthode de planification familiale après l’accouchement ?',
    variantes: [
      'Contraception après l’accouchement',
      'Peut-on tomber enceinte en allaitant ?',
      'Espacer les naissances',
    ],
    reponse:
      'Une nouvelle grossesse est possible quelques semaines après l’accouchement, même avant le retour des règles. L’allaitement exclusif protège pendant 6 mois seulement si le bébé ne prend que le sein jour et nuit et que les règles ne sont pas revenues (méthode MAMA). Parlez dès la CPN ou après l’accouchement des méthodes compatibles avec l’allaitement : attendre au moins 2 ans entre deux grossesses protège la mère et l’enfant.',
    categorie: 'planning_familial',
    ordre: 14,
  },
  {
    code: 'pf-methodes',
    question: 'Quelles méthodes de planification familiale existent ?',
    variantes: [
      'Comment éviter une grossesse ?',
      'Quelle contraception choisir ?',
      'Les méthodes contraceptives',
    ],
    reponse:
      'Il existe des méthodes de longue durée (implant, DIU), de courte durée (injectable, pilule, préservatif, collier du cycle) et la contraception d’urgence. Chacune a ses avantages : consultez l’écran « Planification familiale » puis choisissez avec un agent de santé celle qui vous convient.',
    categorie: 'planning_familial',
    ordre: 15,
  },
  {
    code: 'pf-oubli-pilule',
    question: 'J’ai oublié ma pilule, que faire ?',
    variantes: ['Oubli de pilule', 'Pilule oubliée hier'],
    reponse:
      'Prenez la pilule oubliée dès que vous y pensez, même si cela fait deux comprimés le même jour, puis continuez normalement. Si l’oubli dépasse 24 heures ou concerne plusieurs comprimés, utilisez un préservatif pendant 7 jours et demandez conseil à un agent de santé (une contraception d’urgence peut être nécessaire).',
    categorie: 'planning_familial',
    ordre: 16,
  },
  {
    code: 'hygiene-mains',
    question: 'Pourquoi se laver les mains avec du savon ?',
    variantes: ['Quand se laver les mains ?', 'Comment éviter la diarrhée chez l’enfant ?'],
    reponse:
      'Le lavage des mains au savon évite de nombreuses maladies, dont la diarrhée. Lavez-vous les mains avant de préparer à manger, avant de nourrir l’enfant, après être allée aux toilettes et après avoir changé le bébé. Donnez de l’eau traitée ou bouillie.',
    categorie: 'hygiene',
    ordre: 17,
  },
  {
    code: 'diarrhee-enfant',
    question: 'Que faire si mon enfant a la diarrhée ?',
    variantes: ['Mon bébé a la diarrhée', 'Diarrhée de l’enfant que donner ?'],
    reponse:
      'Continuez le sein et les repas, et donnez des SRO (sels de réhydratation orale) après chaque selle liquide, avec du zinc si l’agent de santé en donne. Allez au centre de santé si l’enfant ne boit plus, vomit tout, a du sang dans les selles, est très fatigué ou a les yeux creux.',
    categorie: 'bebe',
    ordre: 18,
  },
].map((entry) => ({ ...entry, publie: true }));
