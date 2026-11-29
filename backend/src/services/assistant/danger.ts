import { normalize } from './text';

/**
 * Signes de danger (grossesse, accouchement, nouveau-né) : si la question en
 * évoque un, l'assistant oriente d'abord vers le centre de santé et le
 * signalement d'alerte, quelle que soit la réponse trouvée. Volontairement
 * large : mieux vaut une orientation de trop qu'une de moins.
 */
const DANGER_PATTERNS: RegExp[] = [
  /\bsaign/,
  /\bhemorrag/,
  /perte(s)? de sang/,
  /\bconvuls/,
  /\bcrise(s)?\b/,
  /\bfievre\b/,
  /\b(tres|grosse|forte) chaleur/,
  /(mal|maux|douleur(s)?) (de|a la) tete (fort|forte|violent|intense|terrible)/,
  /(vision|vue) (trouble|floue)|voi(s|t) (flou|trouble)|des mouches devant/,
  /perte(s)? des eaux|perdu (les|mes) eaux|poche des eaux|(eau|liquide) qui coule/,
  /(bebe|enfant) (ne )?bouge (plus|pas|moins)|ne sens plus (le )?bebe|(mouvements?|coups) (du bebe )?(diminu|arret)/,
  /douleur(s)? (au |du |dans le )?ventre (tres )?(forte|intense|violente)|ventre (tres )?dur/,
  /evanoui|perd(u)? connaissance|s est effondre/,
  /(respire|respirer) (mal|vite|difficile)|difficulte(s)? a respirer|essouffl/,
  /(visage|mains|pieds|jambes) (tres )?gonfle/,
  /\bne tete (plus|pas)\b|refuse (de )?(teter|le sein)/,
  /(bebe|nourrisson|enfant) (tres )?jaune/,
  /cordon .*(odeur|pus|rouge)/,
  /\b(diarrhee|vomi).*(sang|beaucoup|tout le temps)/,
];

export function mentionsDanger(question: string): boolean {
  const text = normalize(question);
  return DANGER_PATTERNS.some((pattern) => pattern.test(text));
}

export const DANGER_MESSAGE =
  'Ce que vous décrivez peut être un signe de danger. N’attendez pas : allez tout de suite au centre de santé ' +
  'le plus proche, ou signalez-le depuis l’application pour que votre agent vous contacte.';
