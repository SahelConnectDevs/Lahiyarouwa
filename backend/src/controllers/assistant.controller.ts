import type { Request, Response } from 'express';

import type { AssistantStatut } from '../models/AssistantQuestion';
import type { Langue } from '../models/Conseil';
import * as assistantService from '../services/assistant.service';
import * as reglageService from '../services/assistantReglage.service';
import { asyncHandler } from '../utils/asyncHandler';
import { readPagination } from '../utils/pagination';
import { bodyData, queryData, routeParam } from '../utils/request';

export const ask = asyncHandler(async (req: Request, res: Response) => {
  const { question, langue } = bodyData<{ question: string; langue?: Langue }>(req);
  res.status(200).json(await assistantService.ask(question, langue));
});

export const feedback = asyncHandler(async (req: Request, res: Response) => {
  const { id, utile } = bodyData<{ id: string; utile: boolean }>(req);
  await assistantService.feedback(id, utile);
  res.status(204).end();
});

export const starter = asyncHandler(async (req: Request, res: Response) => {
  const { langue } = queryData<{ langue?: Langue }>(req);
  res.status(200).json(await assistantService.starterQuestions(langue));
});

export const getFaq = asyncHandler(async (req: Request, res: Response) => {
  const { langue } = queryData<{ langue?: Langue }>(req);
  res.status(200).json(await assistantService.getPublished(routeParam(req, 'id'), langue));
});

export const languages = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await reglageService.activeLanguages());
});

// --- Admin -------------------------------------------------------------------

export const stats = asyncHandler(async (req: Request, res: Response) => {
  const { jours } = queryData<{ jours?: number }>(req);
  res.status(200).json(await assistantService.stats(jours));
});

export const reglages = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await reglageService.listReglages());
});

export const updateReglage = asyncHandler(async (req: Request, res: Response) => {
  const input = bodyData<Partial<reglageService.Reglage>>(req);
  res.status(200).json(await reglageService.updateReglage(routeParam(req, 'langue') as Langue, input));
});

export const questions = asyncHandler(async (req: Request, res: Response) => {
  const filter = queryData<{ statut?: AssistantStatut; utile?: boolean }>(req);
  res.status(200).json(await assistantService.listQuestions(filter, readPagination(req, 30)));
});
