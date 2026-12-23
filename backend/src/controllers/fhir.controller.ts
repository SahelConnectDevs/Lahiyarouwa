import type { NextFunction, Request, Response } from 'express';

import * as fhirService from '../services/fhir.service';
import { operationOutcome, searchset } from '../services/fhir/resources';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { currentUser, routeParam } from '../utils/request';

// Façade FHIR R4 (voir services/fhir.service.ts et NORMES.md). Les réponses
// sont en application/fhir+json, y compris les erreurs (OperationOutcome).

/** URL de base absolue de la façade, ex. https://api.lahiyarouwadayaro.com/api/fhir. */
const baseUrl = (req: Request) => `${req.protocol}://${req.get('host')}${req.baseUrl}`;
/** URL complète de la requête, pour le lien « self » des Bundles. */
const selfUrl = (req: Request) => `${req.protocol}://${req.get('host')}${req.originalUrl}`;

function sendFhir(res: Response, body: unknown, status = 200): void {
  res.status(status).type('application/fhir+json').send(JSON.stringify(body));
}

/** « Patient/abc » ou « abc » → « abc » (Express 5 relit req.query : on nettoie ici). */
const patientParam = (req: Request) => String(req.query.patient).replace(/^Patient\//, '');

export function metadata(req: Request, res: Response): void {
  sendFhir(res, fhirService.capabilityStatement(baseUrl(req)));
}

export const readPatient = asyncHandler(async (req: Request, res: Response) => {
  sendFhir(res, await fhirService.readPatient(currentUser(req), routeParam(req, 'id')));
});

export const everything = asyncHandler(async (req: Request, res: Response) => {
  const resources = await fhirService.everything(currentUser(req), routeParam(req, 'id'));
  sendFhir(res, searchset(baseUrl(req), resources, selfUrl(req)));
});

export const search = asyncHandler(async (req: Request, res: Response) => {
  const type = routeParam(req, 'type') as fhirService.SearchableType;
  const resources = await fhirService.search(currentUser(req), type, patientParam(req));
  sendFhir(res, searchset(baseUrl(req), resources, selfUrl(req)));
});

export const locations = asyncHandler(async (req: Request, res: Response) => {
  sendFhir(res, searchset(baseUrl(req), await fhirService.listLocations(), selfUrl(req)));
});

export const readLocation = asyncHandler(async (req: Request, res: Response) => {
  sendFhir(res, await fhirService.readLocation(routeParam(req, 'id')));
});

export const codeSystems = asyncHandler(async (req: Request, res: Response) => {
  sendFhir(res, searchset(baseUrl(req), await fhirService.listCodeSystems(), selfUrl(req)));
});

export const readCodeSystem = asyncHandler(async (req: Request, res: Response) => {
  sendFhir(res, await fhirService.readCodeSystem(routeParam(req, 'id')));
});

export function unknownRoute(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`Interaction FHIR non prise en charge : ${req.method} ${req.originalUrl}`));
}

// Express reconnaît un gestionnaire d'erreurs à ses 4 paramètres : _next doit rester.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    const details = err.fieldErrors ? ` ${Object.values(err.fieldErrors).join(' ')}` : '';
    sendFhir(res, operationOutcome(err.statusCode, `${err.message}${details}`), err.statusCode);
    return;
  }
  sendFhir(res, operationOutcome(500, 'Erreur interne du serveur.'), 500);
}
