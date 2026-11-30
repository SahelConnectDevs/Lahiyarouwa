import type { QueryFilter } from 'mongoose';

import { Child } from '../models/Child';
import type { Langue } from '../models/Conseil';
import { NutritionFiche, type NutritionFicheDocument, type NutritionPeriode } from '../models/NutritionFiche';
import { makeContentService } from './content.service';
import * as grossesseService from './grossesse.service';

export const nutritionAdmin = makeContentService<NutritionFicheDocument>(NutritionFiche, {
  label: 'Fiche nutrition',
  sort: { periode: 1, ordre: 1 },
  uniqueField: 'code',
});

/** Allaitement recommandé jusqu'à 2 ans : au-delà, plus de fiches « allaitement ». */
const ALLAITEMENT_MOIS = 24;

/** Âge en mois révolus. */
export function ageInMonths(birth: Date, now = new Date()): number {
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

/**
 * Fiches publiées ; `semaine` / `ageMois` gardent celles dont la fenêtre les
 * inclut (ou sans fenêtre). Sans fiche dans la langue demandée : en français.
 */
export async function listPublished(filter: {
  periode?: NutritionPeriode;
  semaine?: number;
  ageMois?: number;
  langue?: Langue;
}): Promise<NutritionFicheDocument[]> {
  const query: QueryFilter<NutritionFicheDocument> = { publie: true, langue: filter.langue ?? 'fr' };
  if (filter.periode) query.periode = filter.periode;
  const and: QueryFilter<NutritionFicheDocument>[] = [];
  if (filter.semaine !== undefined) {
    and.push(
      { $or: [{ semaineMin: null }, { semaineMin: { $lte: filter.semaine } }] },
      { $or: [{ semaineMax: null }, { semaineMax: { $gte: filter.semaine } }] },
    );
  }
  if (filter.ageMois !== undefined) {
    and.push(
      { $or: [{ ageMinMois: null }, { ageMinMois: { $lte: filter.ageMois } }] },
      { $or: [{ ageMaxMois: null }, { ageMaxMois: { $gte: filter.ageMois } }] },
    );
  }
  if (and.length) query.$and = and;
  const found = await NutritionFiche.find(query).sort({ ordre: 1, createdAt: -1 }).limit(100);
  if (found.length || query.langue === 'fr') return found;
  return listPublished({ ...filter, langue: 'fr' });
}

/**
 * Fiches personnalisées : celles de la semaine de grossesse en cours, de
 * l'allaitement si un enfant a moins de 2 ans, et de l'âge de chaque enfant.
 */
export async function forUser(userId: string, langue: Langue = 'fr', now = new Date()) {
  const [pregnancy, children] = await Promise.all([
    grossesseService.getCurrent(userId),
    Child.find({ user: userId }).sort({ dateNaissance: -1 }),
  ]);
  const ages = children.map((child) => ({ child, ageMois: ageInMonths(child.dateNaissance, now) }));

  const [grossesse, allaitement, enfants] = await Promise.all([
    pregnancy
      ? listPublished({ periode: 'grossesse', semaine: pregnancy.semaine, langue })
      : Promise.resolve([]),
    ages.some((a) => a.ageMois < ALLAITEMENT_MOIS)
      ? listPublished({ periode: 'allaitement', langue })
      : Promise.resolve([]),
    Promise.all(
      ages.map(async ({ child, ageMois }) => ({
        enfant: { id: child._id.toString(), prenom: child.prenom, ageMois },
        fiches: await listPublished({ periode: 'enfant', ageMois, langue }),
      })),
    ),
  ]);

  return {
    grossesse: pregnancy ? { semaine: pregnancy.semaine, fiches: grossesse } : null,
    allaitement,
    enfants: enfants.filter((e) => e.fiches.length > 0),
  };
}
