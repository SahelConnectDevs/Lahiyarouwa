import type { Request, Response } from 'express';

import type { Langue } from '../models/Conseil';
import type { Onglet } from '../models/TabGuide';
import * as tabGuideService from '../services/tabGuide.service';
import { asyncHandler } from '../utils/asyncHandler';
import { bodyData, currentUserId, queryData, routeParam } from '../utils/request';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const { langue } = queryData<{ langue?: Langue }>(req);
  res.status(200).json(await tabGuideService.guidesFor(langue ?? 'fr'));
});

export const adminList = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await tabGuideService.listForAdmin());
});

export const adminSave = asyncHandler(async (req: Request, res: Response) => {
  await tabGuideService.saveGuide(
    currentUserId(req),
    routeParam(req, 'onglet') as Onglet,
    routeParam(req, 'langue') as Langue,
    bodyData<{ texte?: string; publie?: boolean }>(req),
  );
  res.status(200).json(await tabGuideService.listForAdmin());
});
