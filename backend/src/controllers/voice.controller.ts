import type { Request, Response } from 'express';

import type { Langue } from '../models/Conseil';
import * as voiceService from '../services/voice.service';
import { asyncHandler } from '../utils/asyncHandler';
import { currentUser, currentUserId, queryData, routeParam } from '../utils/request';

/** Corps brut (audio) lu par express.raw() sur la route ; vide si le type ne correspond pas. */
function audioOf(req: Request): Buffer {
  return Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
}

const view = (doc: { _id: unknown; duree?: number | null; date: Date }) => ({
  id: String(doc._id),
  duree: doc.duree ?? null,
  date: doc.date,
});

/** POST /alertes/:id/vocal : message vocal joint à un signalement. */
export const attachToAlert = asyncHandler(async (req: Request, res: Response) => {
  const { duree } = queryData<{ duree?: number }>(req);
  const doc = await voiceService.saveVoice(currentUser(req), {
    contexte: 'alerte',
    alerteId: routeParam(req, 'id'),
    duree,
    mime: req.get('content-type') ?? '',
    data: audioOf(req),
  });
  res.status(201).json(view(doc));
});

/** POST /assistant/vocal : message vocal pour l'agent, depuis l'assistant. */
export const sendFromAssistant = asyncHandler(async (req: Request, res: Response) => {
  const { duree, langue } = queryData<{ duree?: number; langue?: Langue }>(req);
  const user = currentUser(req);
  const doc = await voiceService.saveVoice(user, {
    contexte: 'assistant',
    langue,
    duree,
    mime: req.get('content-type') ?? '',
    data: audioOf(req),
  });
  res.status(201).json({
    ...view(doc),
    message: user.relais
      ? 'Votre message vocal a été envoyé à votre agent communautaire. Il vous rappellera.'
      : 'Votre message vocal a été envoyé à l’équipe de santé, qui vous rappellera.',
  });
});

export const listenLink = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await voiceService.listenLink(currentUser(req), routeParam(req, 'id')));
});

/** GET /vocaux/:id/audio?exp&sig : le fichier, pour un lien d'écoute valide. */
export const audio = asyncHandler(async (req: Request, res: Response) => {
  const { exp, sig } = queryData<{ exp: number; sig: string }>(req);
  const file = await voiceService.openAudio(routeParam(req, 'id'), exp, sig);
  res.sendFile(file.path, {
    headers: {
      'Content-Type': file.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

export const relaisList = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await voiceService.listForRelais(currentUserId(req)));
});

export const adminList = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await voiceService.listWithoutAgent());
});
