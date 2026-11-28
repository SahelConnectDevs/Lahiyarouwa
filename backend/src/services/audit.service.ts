import type { QueryFilter } from 'mongoose';

import { AuditLog, type AuditLogDocument } from '../models/AuditLog';
import { User } from '../models/User';
import { escapeRegex, paginated, type Paginated, type Pagination } from '../utils/pagination';

export interface AuditEntry {
  acteur?: string;
  role?: string;
  action: string;
  cible?: { type: string; id?: string };
  details?: Record<string, unknown>;
  ip?: string;
}

/**
 * Enregistre une action. Ne fait jamais échouer la requête qui l'appelle :
 * une panne du journal est signalée dans les logs du serveur, pas à l'utilisateur.
 */
export async function record(entry: AuditEntry): Promise<void> {
  try {
    await AuditLog.create({ ...entry, date: new Date() });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Journal d’audit indisponible :', error);
  }
}

export interface AuditView {
  id: string;
  date: Date;
  action: string;
  acteur: { id: string; name: string; role: string } | null;
  cible: { type?: string; id?: string; label?: string } | null;
  details: Record<string, unknown> | null;
  ip: string | null;
}

/** Journal paginé, le plus récent d'abord, avec les noms de l'auteur et de la cible (compte). */
export async function list(
  filter: { acteur?: string; action?: string; du?: Date; au?: Date; cible?: string },
  pagination: Pagination,
): Promise<Paginated<AuditView>> {
  const query: QueryFilter<AuditLogDocument> = {};
  if (filter.acteur) query.acteur = filter.acteur;
  if (filter.action) query.action = new RegExp(`^${escapeRegex(filter.action)}`);
  if (filter.cible) query['cible.id'] = filter.cible;
  if (filter.du || filter.au) {
    query.date = { ...(filter.du ? { $gte: filter.du } : {}), ...(filter.au ? { $lte: filter.au } : {}) };
  }
  const [rows, total] = await Promise.all([
    AuditLog.find(query)
      .sort({ date: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit),
    AuditLog.countDocuments(query),
  ]);

  const userIds = new Set<string>();
  for (const row of rows) {
    if (row.acteur) userIds.add(row.acteur.toString());
    if (row.cible?.type === 'user' && row.cible.id) userIds.add(row.cible.id);
  }
  const users = await User.find({ _id: { $in: [...userIds] } }, 'name role');
  const userById = new Map(users.map((u) => [u._id.toString(), u]));

  return paginated(
    rows.map((row) => {
      const acteur = row.acteur ? userById.get(row.acteur.toString()) : undefined;
      const cibleUser = row.cible?.type === 'user' && row.cible.id ? userById.get(row.cible.id) : undefined;
      return {
        id: row._id.toString(),
        date: row.date,
        action: row.action,
        acteur: acteur ? { id: acteur._id.toString(), name: acteur.name, role: acteur.role } : null,
        cible: row.cible?.type
          ? { type: row.cible.type, id: row.cible.id ?? undefined, label: cibleUser?.name }
          : null,
        details: (row.details as Record<string, unknown> | undefined) ?? null,
        ip: row.ip ?? null,
      };
    }),
    total,
    pagination,
  );
}
