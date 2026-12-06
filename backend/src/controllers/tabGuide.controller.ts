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

const target = (req: Request) => ({
  onglet: routeParam(req, 'onglet') as Onglet,
  langue: routeParam(req, 'langue') as Langue,
});

/** PUT /admin/guides/:onglet/:langue/audio : corps = l'enregistrement, `?duree=` (s). */
export const adminSaveAudio = asyncHandler(async (req: Request, res: Response) => {
  const { onglet, langue } = target(req);
  const { duree } = queryData<{ duree?: number }>(req);
  await tabGuideService.saveGuideAudio(currentUserId(req), onglet, langue, {
    mime: req.get('content-type') ?? '',
    data: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
    duree,
  });
  res.status(200).json(await tabGuideService.listForAdmin());
});

export const adminDeleteAudio = asyncHandler(async (req: Request, res: Response) => {
  const { onglet, langue } = target(req);
  await tabGuideService.deleteGuideAudio(onglet, langue);
  res.status(200).json(await tabGuideService.listForAdmin());
});

/** Sert un enregistrement : publié pour l'app, brouillon compris pour l'admin. */
const serveAudio = (draft: boolean) =>
  asyncHandler(async (req: Request, res: Response) => {
    const { onglet, langue } = target(req);
    const file = await tabGuideService.openGuideAudio(onglet, langue, { draft });
    res.sendFile(file.path, {
      headers: {
        'Content-Type': file.mime,
        // Public : l'URL change (?v=) à chaque nouvel enregistrement.
        'Cache-Control': draft ? 'private, no-store' : 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });

export const publicAudio = serveAudio(false);
export const adminAudio = serveAudio(true);
