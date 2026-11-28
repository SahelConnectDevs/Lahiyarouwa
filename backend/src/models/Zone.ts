import { Schema, model, type HydratedDocumentFromSchema } from 'mongoose';

import { baseSchemaOptions } from './schemaOptions';

/** Découpage administratif du Niger, du plus large au plus fin. */
export const ZONE_TYPES = ['region', 'departement', 'commune', 'quartier'] as const;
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
  },
  baseSchemaOptions,
);

// Deux zones sœurs ne portent pas le même nom.
zoneSchema.index({ parent: 1, nom: 1 }, { unique: true, collation: { locale: 'fr', strength: 1 } });

export type ZoneDocument = HydratedDocumentFromSchema<typeof zoneSchema>;

export const Zone = model('Zone', zoneSchema);
