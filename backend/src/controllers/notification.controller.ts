import type { Request, Response } from 'express';

import * as notificationService from '../services/notification.service';
import { asyncHandler } from '../utils/asyncHandler';
import { bodyData, currentUserId, queryData } from '../utils/request';

/** { items, nonLues } ; `?depuis=` ne renvoie que les plus récentes (synchronisation de l'app). */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const { depuis, limit } = queryData<{ depuis?: string; limit?: number }>(req);
  res.status(200).json(
    await notificationService.list(currentUserId(req), {
      depuis: depuis ? new Date(depuis) : undefined,
      limit,
    }),
  );
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const { ids } = bodyData<{ ids?: string[] }>(req);
  res.status(200).json({ marquees: await notificationService.markRead(currentUserId(req), ids) });
});

// --- Admin -------------------------------------------------------------------

export const broadcast = asyncHandler(async (req: Request, res: Response) => {
  res
    .status(201)
    .json(await notificationService.broadcast(bodyData<notificationService.BroadcastInput>(req)));
});

export const broadcastHistory = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await notificationService.broadcastHistory();
  res.status(200).json(
    rows.map((r) => ({
      titre: r._id.titre,
      date: r._id.date,
      corps: r.corps,
      destinataires: r.destinataires,
      lus: r.lus,
    })),
  );
});
