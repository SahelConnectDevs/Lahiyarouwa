import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { baseSchemaOptions } from './schemaOptions';

/**
 * Découpage administratif du Niger, du plus large au plus fin, puis les
 * structures de santé (CSI, case de santé, hôpital…). Une structure est une
 * feuille de l'arbre : elle n'a pas de sous-zone et aucun compte n'y est
 * rattaché (ce n'est pas un lieu de résidence). En FHIR, les zones sont des
 * « juridictions » et les structures des « établissements » (IHE mCSD).
 */
export const ZONE_TYPES = ['region', 'departement', 'commune', 'quartier', 'structure'] as const;
export type ZoneType = (typeof ZONE_TYPES)[number];

/**
 * Zone d'intervention (agents) ou de résidence (bénéficiaires), organisée en
 * arbre : région › département › commune › quartier ou village. Gérée depuis
 * l'admin-web ; sert au rattachement des comptes et au filtrage des indicateurs.
 */
const zoneSchema = new Schema(
  {
    nom: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: ZONE_TYPES, required: true },
    parent: { type: Schema.Types.ObjectId, ref: 'Zone', index: true },
    actif: { type: Boolean, default: true },
    /**
     * Identifiant de l'unité d'organisation correspondante dans le DHIS2
     * national (UID ou code, selon DHIS2_ID_SCHEME). Sert à l'export ADX des
     * indicateurs (services/dhis2.service.ts, NORMES.md étape 4).
     */
    codeDhis2: { type: String, trim: true, maxlength: 50 },
  },
  baseSchemaOptions,
);

// Deux zones sœurs ne portent pas le même nom.
// Deux zones ne peuvent pas pointer vers la même unité DHIS2.
zoneSchema.index(
  { codeDhis2: 1 },
  { unique: true, partialFilterExpression: { codeDhis2: { $type: 'string' } }, name: 'code_dhis2_unique' },
);
zoneSchema.index({ parent: 1, nom: 1 }, { unique: true, collation: { locale: 'fr', strength: 1 } });

export type ZoneDocument = HydratedDocumentFromSchema<typeof zoneSchema>;

export const Zone = model('Zone', zoneSchema);
