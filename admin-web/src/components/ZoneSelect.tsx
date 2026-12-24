import { api } from '../api/client';
import type { Zone } from '../api/types';
import { useApi } from '../hooks/useApi';

/** Valeur spéciale : lieu saisi en texte libre, hors de la liste des zones. */
export const FREE_TEXT = '__libre';

/**
 * Liste déroulante des zones actives, indentées selon leur niveau
 * (région › commune › quartier). `endpoint` : /admin/zones ou /relais/zones.
 * Les structures de santé n'y figurent pas : ce ne sont pas des lieux de résidence.
 */
export function ZoneSelect({
  endpoint,
  value,
  onChange,
  allowFreeText = false,
  emptyLabel = 'Aucune zone',
  ariaLabel,
}: {
  endpoint: '/admin/zones' | '/relais/zones';
  value: string;
  onChange(value: string): void;
  allowFreeText?: boolean;
  emptyLabel?: string;
  ariaLabel?: string;
}) {
  const zones = useApi((signal) => api<Zone[]>(endpoint, { signal }), `zones-${endpoint}`);
  const active = (zones.data ?? []).filter((z) => z.actif && z.type !== 'structure');
  return (
    <select value={value} aria-label={ariaLabel} onChange={(e) => onChange(e.target.value)}>
      <option value="">{emptyLabel}</option>
      {active.map((z) => (
        <option key={z.id} value={z.id}>
          {`${'   '.repeat(z.niveau)}${z.nom}`}
        </option>
      ))}
      {allowFreeText && <option value={FREE_TEXT}>Autre lieu (texte libre)…</option>}
    </select>
  );
}
