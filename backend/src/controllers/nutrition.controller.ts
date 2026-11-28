import type { Request, Response } from 'express';

import type { Langue } from '../models/Conseil';
import type { NutritionPeriode } from '../models/NutritionFiche';
import * as nutritionService from '../services/nutrition.service';
import { asyncHandler } from '../utils/asyncHandler';
import { currentUserId, queryData } from '../utils/request';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const filter = queryData<{
    periode?: NutritionPeriode;
    semaine?: number;
    ageMois?: number;
    langue?: Langue;
  }>(req);
  res.status(200).json(await nutritionService.listPublished(filter));
});

/** Fiches de la grossesse en cours, de l'allaitement et de l'âge de chaque enfant. */
export const forMe = asyncHandler(async (req: Request, res: Response) => {
  const { langue } = queryData<{ langue?: Langue }>(req);
  res.status(200).json(await nutritionService.forUser(currentUserId(req), langue));
});
