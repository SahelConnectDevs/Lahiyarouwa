import { Types } from 'mongoose';

import { User } from '../models/User';
import { Zone, type ZoneDocument, type ZoneType } from '../models/Zone';
import { AppError } from '../utils/AppError';

export interface ZoneView {
  id: string;
  nom: string;
  type: ZoneType;
  parent: string | null;
  actif: boolean;
  /** Unité d'organisation DHIS2 correspondante (null tant qu'elle n'est pas renseignée). */
  codeDhis2: string | null;
  /** Chemin complet, ex. « Niamey › Commune V › Lazaret ». */
  chemin: string;
  niveau: number;
}

const SEPARATOR = ' › ';

/** Toutes les zones avec leur chemin, triées pour s'afficher en arbre (parent avant enfants). */
export async function tree(filter: { actifSeulement?: boolean } = {}): Promise<ZoneView[]> {
  const zones = await Zone.find().sort({ nom: 1 }).collation({ locale: 'fr', strength: 1 });
  const byParent = new Map<string, ZoneDocument[]>();
  for (const zone of zones) {
    const key = zone.parent?.toString() ?? '';
    byParent.set(key, [...(byParent.get(key) ?? []), zone]);
  }
  const out: ZoneView[] = [];
  const walk = (parentId: string, chemin: string[], parentActif: boolean) => {
    for (const zone of byParent.get(parentId) ?? []) {
      const actif = parentActif && zone.actif;
      const path = [...chemin, zone.nom];
      if (!filter.actifSeulement || actif) {
        out.push({
          id: zone._id.toString(),
          nom: zone.nom,
          type: zone.type as ZoneType,
          parent: zone.parent?.toString() ?? null,
          actif,
          codeDhis2: zone.codeDhis2 ?? null,
          chemin: path.join(SEPARATOR),
          niveau: path.length - 1,
        });
      }
      walk(zone._id.toString(), path, actif);
    }
  };
  walk('', [], true);
  return out;
}

/** Arbre admin avec, pour chaque zone, le nombre de comptes qui y sont rattachés directement. */
export async function adminTree() {
  const [zones, counts] = await Promise.all([
    tree(),
    User.aggregate<{ _id: { zone: unknown; role: string }; n: number }>([
      { $match: { zone: { $exists: true } } },
      { $group: { _id: { zone: '$zone', role: '$role' }, n: { $sum: 1 } } },
    ]),
  ]);
  const count = (zoneId: string, role: string) =>
    counts.find((c) => String(c._id.zone) === zoneId && c._id.role === role)?.n ?? 0;
  return zones.map((z) => ({ ...z, beneficiaires: count(z.id, 'user'), agents: count(z.id, 'relais') }));
}

/** La zone et toutes ses sous-zones (pour filtrer « commune V » avec ses quartiers). */
export async function withDescendants(zoneId: string): Promise<Types.ObjectId[]> {
  const zones = await Zone.find({}, 'parent');
  const ids = [new Types.ObjectId(zoneId)];
  for (let i = 0; i < ids.length; i += 1) {
    for (const z of zones) if (z.parent?.equals(ids[i]!)) ids.push(z._id);
  }
  return ids;
}

/** Chemin d'une zone active, ou erreur 422 sur `field`. */
export async function requireActivePath(zoneId: string, field = 'zone'): Promise<string> {
  const zone = (await tree({ actifSeulement: true })).find((z) => z.id === zoneId);
  if (!zone) throw AppError.validation('Données invalides.', { [field]: 'Zone inconnue ou désactivée.' });
  if (zone.type === 'structure') {
    throw AppError.validation('Données invalides.', {
      [field]:
        'Une structure de santé n’est pas un lieu de résidence : choisissez un quartier ou un village.',
    });
  }
  return zone.chemin;
}

async function assertParent(parentId: string | null | undefined, selfId?: string): Promise<void> {
  if (!parentId) return;
  const parent = await Zone.findById(parentId, 'type');
  if (!parent) {
    throw AppError.validation('Données invalides.', { parent: 'Zone parente introuvable.' });
  }
  if (parent.type === 'structure') {
    throw AppError.validation('Données invalides.', {
      parent: 'Une structure de santé ne contient pas de sous-zone.',
    });
  }
  if (selfId && (await withDescendants(selfId)).some((id) => id.equals(parentId))) {
    throw AppError.validation('Données invalides.', {
      parent: 'Une zone ne peut pas être placée sous elle-même ou sous une de ses sous-zones.',
    });
  }
}

function duplicate(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

/** Doublon : même nom au même endroit, ou code DHIS2 déjà pris par une autre zone. */
function duplicateError(error: unknown): AppError {
  const keys = (error as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
  return 'codeDhis2' in keys
    ? AppError.validation('Données invalides.', {
        codeDhis2: 'Ce code DHIS2 est déjà utilisé par une autre zone.',
      })
    : AppError.validation('Données invalides.', { nom: 'Cette zone existe déjà à cet endroit.' });
}

export async function create(input: {
  nom: string;
  type: ZoneType;
  parent?: string;
  codeDhis2?: string | null;
}): Promise<ZoneView> {
  await assertParent(input.parent);
  try {
    const zone = await Zone.create({
      ...input,
      parent: input.parent || undefined,
      codeDhis2: input.codeDhis2 || undefined,
    });
    return (await tree()).find((z) => z.id === zone._id.toString())!;
  } catch (error) {
    if (duplicate(error)) throw duplicateError(error);
    throw error;
  }
}

/**
 * Renomme, déplace ou (dés)active une zone. Le chemin affiché des comptes
 * rattachés (`User.secteur`) est recalculé pour cette zone et ses sous-zones.
 */
export async function update(
  zoneId: string,
  input: {
    nom?: string;
    type?: ZoneType;
    parent?: string | null;
    actif?: boolean;
    codeDhis2?: string | null;
  },
): Promise<ZoneView> {
  const zone = await Zone.findById(zoneId);
  if (!zone) throw AppError.notFound('Zone introuvable.');
  if (input.parent !== undefined) await assertParent(input.parent, zoneId);
  if (input.type === 'structure' && zone.type !== 'structure') {
    const [children, users] = await Promise.all([
      Zone.exists({ parent: zoneId }),
      User.countDocuments({ zone: zoneId }),
    ]);
    if (children || users) {
      throw AppError.validation('Données invalides.', {
        type: 'Une zone qui a des sous-zones ou des comptes rattachés ne peut pas devenir une structure de santé.',
      });
    }
  }
  if (input.nom !== undefined) zone.nom = input.nom;
  if (input.type !== undefined) zone.type = input.type;
  if (input.actif !== undefined) zone.actif = input.actif;
  if (input.parent !== undefined) zone.set('parent', input.parent ?? undefined);
  if (input.codeDhis2 !== undefined) zone.set('codeDhis2', input.codeDhis2 || undefined);
  try {
    await zone.save();
  } catch (error) {
    if (duplicate(error)) throw duplicateError(error);
    throw error;
  }
  await refreshUserLabels(await withDescendants(zoneId));
  return (await tree()).find((z) => z.id === zoneId)!;
}

/** Supprime une zone vide : sans sous-zone ni compte rattaché. */
export async function remove(zoneId: string): Promise<void> {
  if (!(await Zone.exists({ _id: zoneId }))) throw AppError.notFound('Zone introuvable.');
  if (await Zone.exists({ parent: zoneId })) {
    throw AppError.conflict('Cette zone contient des sous-zones : supprimez-les ou déplacez-les d’abord.');
  }
  const users = await User.countDocuments({ zone: zoneId });
  if (users) {
    throw AppError.conflict(
      `${users} compte${users > 1 ? 's sont rattachés' : ' est rattaché'} à cette zone : changez leur zone ou désactivez-la plutôt.`,
    );
  }
  await Zone.deleteOne({ _id: zoneId });
}

async function refreshUserLabels(zoneIds: Types.ObjectId[]): Promise<void> {
  const paths = new Map((await tree()).map((z) => [z.id, z.chemin]));
  await Promise.all(
    zoneIds.map((id) => User.updateMany({ zone: id }, { $set: { secteur: paths.get(id.toString()) } })),
  );
}
