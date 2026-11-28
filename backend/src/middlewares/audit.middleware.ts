import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { matchedData } from 'express-validator';

import * as auditService from '../services/audit.service';

/** Champs dont on journalise aussi la valeur (non sensibles) ; pour les autres, seulement le nom. */
const VALUE_FIELDS = new Set([
  'role',
  'isActive',
  'relais',
  'statut',
  'publie',
  'actif',
  'type',
  'modeConsentement',
]);

/**
 * Journalise l'action une fois la réponse envoyée, si elle a réussi (< 400).
 * À placer après `validate` : seuls les champs validés (matchedData) sont
 * pris en compte, et seuls leurs noms sont gardés — jamais les valeurs
 * libres (notes, contenu, mots de passe).
 *
 *   router.patch('/users/:id', objectIdParam(), updateUserValidator, validate, audit('user.update', 'user'), ...)
 */
export function audit(action: string, cibleType?: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const body = matchedData(req, { locations: ['body'] }) as Record<string, unknown>;
    const query = matchedData(req, { locations: ['query'] }) as Record<string, unknown>;
    res.on('finish', () => {
      if (res.statusCode >= 400 || !req.user) return;
      const champs = Object.keys(body);
      const valeurs = Object.fromEntries(champs.filter((k) => VALUE_FIELDS.has(k)).map((k) => [k, body[k]]));
      const details: Record<string, unknown> = {};
      if (champs.length) details.champs = champs;
      if (Object.keys(valeurs).length) details.valeurs = valeurs;
      if (Object.keys(query).length) details.filtres = query;
      void auditService.record({
        acteur: req.user._id.toString(),
        role: req.user.role,
        action,
        cible: cibleType
          ? { type: cibleType, id: typeof req.params.id === 'string' ? req.params.id : undefined }
          : undefined,
        details: Object.keys(details).length ? details : undefined,
        ip: req.ip,
      });
    });
    next();
  };
}
