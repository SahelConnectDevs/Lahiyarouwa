import type { Request, RequestHandler, Response } from 'express';

import type { AlertStatus } from '../models/Alert';
import type { Role } from '../models/User';
import * as adminService from '../services/admin.service';
import * as alerteService from '../services/alerte.service';
import * as auditService from '../services/audit.service';
import * as dhis2Service from '../services/dhis2.service';
import * as systemService from '../services/system.service';
import * as zoneService from '../services/zone.service';
import * as exportsService from '../services/exports.service';
import * as indicateursService from '../services/indicateurs.service';
import type { IndicatorFilter } from '../services/indicateurs.service';
import { sendCsv } from '../utils/csv';
import type { ContentService } from '../services/content.service';
import { asyncHandler } from '../utils/asyncHandler';
import { readPagination } from '../utils/pagination';
import { bodyData, currentUserId, queryData, routeParam } from '../utils/request';

// --- Tableau de bord -------------------------------------------------------

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await adminService.stats());
});

// --- Indicateurs et exports -------------------------------------------------

/** Filtre des indicateurs : 12 derniers mois par défaut ; `au` inclut toute la journée. */
function indicatorFilter(req: Request): IndicatorFilter {
  // Express 5 relit req.query à chaque accès : les dates arrivent en chaîne (déjà validées).
  const q = queryData<{ du?: string; au?: string; relais?: string; secteur?: string; zone?: string }>(req);
  const fallback = indicateursService.defaultPeriod();
  // Journées entières à l'heure du Niger (UTC+1, sans heure d'été).
  const au = q.au ? new Date(`${q.au.slice(0, 10)}T23:59:59.999+01:00`) : fallback.au;
  const du = q.du
    ? new Date(`${q.du.slice(0, 10)}T00:00:00+01:00`)
    : q.au
      ? indicateursService.defaultPeriod(au).du
      : fallback.du;
  return {
    du,
    au,
    relais: q.relais || undefined,
    secteur: q.secteur || undefined,
    zone: q.zone || undefined,
  };
}

export const indicators = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await indicateursService.compute(indicatorFilter(req)));
});

export const agentsActivity = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await indicateursService.agentsActivity(indicatorFilter(req)));
});

export const exportIndicators = asyncHandler(async (req: Request, res: Response) => {
  const filter = indicatorFilter(req);
  const data = await indicateursService.compute(filter);
  sendCsv(res, `indicateurs_${exportsService.periodSuffix(filter)}.csv`, exportsService.indicatorsCsv(data));
});

export const exportMonthly = asyncHandler(async (req: Request, res: Response) => {
  const filter = indicatorFilter(req);
  const data = await indicateursService.compute(filter);
  sendCsv(
    res,
    `indicateurs-mensuels_${exportsService.periodSuffix(filter)}.csv`,
    exportsService.monthlyCsv(data),
  );
});

export const exportAgents = asyncHandler(async (req: Request, res: Response) => {
  const filter = indicatorFilter(req);
  sendCsv(res, `agents_${exportsService.periodSuffix(filter)}.csv`, await exportsService.agentsCsv(filter));
});

export const exportBeneficiaries = asyncHandler(async (req: Request, res: Response) => {
  const filter = indicatorFilter(req);
  const today = new Date().toISOString().slice(0, 10);
  sendCsv(res, `beneficiaires_${today}.csv`, await exportsService.beneficiariesCsv(filter));
});

/** État de la correspondance avec le DHIS2 national. */
export const dhis2Status = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await dhis2Service.status());
});

/** Indicateurs d'un mois au format IHE ADX, à importer dans DHIS2. */
export const exportDhis2 = asyncHandler(async (req: Request, res: Response) => {
  const { mois } = queryData<{ mois: string }>(req);
  // Générer avant de poser les en-têtes : une erreur doit repartir en JSON.
  const adx = await dhis2Service.adxExport(mois);
  res
    .status(200)
    .set({
      'Content-Type': 'application/adx+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="dhis2_${mois}.adx.xml"`,
      'Cache-Control': 'no-store',
    })
    .send(adx);
});

// --- Zones -------------------------------------------------------------------

export const listZones = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await zoneService.adminTree());
});

export const createZone = asyncHandler(async (req: Request, res: Response) => {
  res.status(201).json(await zoneService.create(bodyData(req)));
});

export const updateZone = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await zoneService.update(routeParam(req, 'id'), bodyData(req)));
});

export const deleteZone = asyncHandler(async (req: Request, res: Response) => {
  await zoneService.remove(routeParam(req, 'id'));
  res.status(204).end();
});

// --- Supervision -----------------------------------------------------------

export const auditLog = asyncHandler(async (req: Request, res: Response) => {
  const q = queryData<{ acteur?: string; cible?: string; action?: string; du?: string; au?: string }>(req);
  const filter = {
    acteur: q.acteur || undefined,
    cible: q.cible || undefined,
    action: q.action || undefined,
    du: q.du ? new Date(`${q.du.slice(0, 10)}T00:00:00+01:00`) : undefined,
    au: q.au ? new Date(`${q.au.slice(0, 10)}T23:59:59.999+01:00`) : undefined,
  };
  res.status(200).json(await auditService.list(filter, readPagination(req, 50)));
});

export const systemStatus = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await systemService.status());
});

// --- Utilisateurs ----------------------------------------------------------

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const filter = queryData<{
    search?: string;
    role?: Role;
    isActive?: boolean;
    relais?: string;
    sansAgent?: boolean;
  }>(req);
  res.status(200).json(await adminService.listUsers(filter, readPagination(req)));
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await adminService.getUser(routeParam(req, 'id')));
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await adminService.updateUser(
    currentUserId(req),
    routeParam(req, 'id'),
    bodyData<{
      role?: Role;
      isActive?: boolean;
      relais?: string | null;
      secteur?: string | null;
      email?: string | null;
    }>(req),
  );
  res.status(200).json(user);
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const result = await adminService.createUser(
    bodyData<Parameters<typeof adminService.createUser>[0]>(req),
    currentUserId(req),
  );
  res.status(201).json(result);
});

export const sendPasswordLink = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await adminService.sendPasswordLink(currentUserId(req), routeParam(req, 'id')));
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(await adminService.resetPassword(currentUserId(req), routeParam(req, 'id')));
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  await adminService.deleteUser(currentUserId(req), routeParam(req, 'id'));
  res.status(204).end();
});

export const listAgents = asyncHandler(async (_req: Request, res: Response) => {
  res.status(200).json(await adminService.listAgents());
});

// --- Alertes ---------------------------------------------------------------

export const listAlerts = asyncHandler(async (req: Request, res: Response) => {
  const filter = queryData<{ statut?: AlertStatus }>(req);
  res.status(200).json(await alerteService.listAll(filter, readPagination(req)));
});

export const updateAlert = asyncHandler(async (req: Request, res: Response) => {
  const alert = await alerteService.updateStatus(
    routeParam(req, 'id'),
    currentUserId(req),
    bodyData<{ statut?: AlertStatus; noteSuivi?: string }>(req),
  );
  res.status(200).json(alert);
});

// --- Contenus (conseils, vaccins, étapes CPN) -------------------------------

/**
 * Handlers CRUD pour un contenu. Les filtres de liste sont les paramètres de
 * query validés (hors pagination), ex: ?categorie=nutrition.
 */
export function contentHandlers<T>(
  service: ContentService<T>,
): Record<'list' | 'get' | 'create' | 'update' | 'remove', RequestHandler> {
  return {
    list: asyncHandler(async (req, res) => {
      const filter = queryData<Record<string, unknown>>(req);
      delete filter.page;
      delete filter.limit;
      res.status(200).json(await service.list(filter, readPagination(req)));
    }),
    get: asyncHandler(async (req, res) => {
      res.status(200).json(await service.get(routeParam(req, 'id')));
    }),
    create: asyncHandler(async (req, res) => {
      res.status(201).json(await service.create(bodyData(req)));
    }),
    update: asyncHandler(async (req, res) => {
      res.status(200).json(await service.update(routeParam(req, 'id'), bodyData(req)));
    }),
    remove: asyncHandler(async (req, res) => {
      await service.remove(routeParam(req, 'id'));
      res.status(204).end();
    }),
  };
}
