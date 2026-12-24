import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { api, ApiError, errorMessage } from '../api/client';
import type { AdminZone, ZoneType } from '../api/types';
import { Badge, Empty, ErrorBox, Loading, Modal, PageHeader } from '../components/ui';
import { useApi } from '../hooks/useApi';

const TYPE_LABELS: Record<ZoneType, string> = {
  region: 'Région',
  departement: 'Département',
  commune: 'Commune',
  quartier: 'Quartier / village',
  structure: 'Structure de santé (CSI, case de santé…)',
};

/** Niveau proposé par défaut sous un parent de ce type. */
const CHILD_TYPE: Record<ZoneType, ZoneType> = {
  region: 'departement',
  departement: 'commune',
  commune: 'quartier',
  quartier: 'quartier',
  structure: 'structure',
};

type Editing = { mode: 'create'; parent: AdminZone | null } | { mode: 'edit'; zone: AdminZone };

/**
 * Zones d'intervention et de résidence (région › département › commune ›
 * quartier) : rattachement des comptes et filtre des indicateurs.
 */
export function ZonesPage() {
  const zones = useApi((signal) => api<AdminZone[]>('/admin/zones', { signal }), 'admin-zones');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(zone: AdminZone) {
    setError(null);
    try {
      await api(`/admin/zones/${zone.id}`, { method: 'PATCH', body: { actif: !zone.actif } });
      zones.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(zone: AdminZone) {
    if (!window.confirm(`Supprimer la zone « ${zone.chemin} » ?`)) return;
    setError(null);
    try {
      await api(`/admin/zones/${zone.id}`, { method: 'DELETE' });
      zones.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Zones"
        subtitle="Régions, communes et quartiers où vivent les femmes et où interviennent les agents."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing({ mode: 'create', parent: null })}>
            + Nouvelle région
          </button>
        }
      />
      {error && <ErrorBox message={error} />}
      {zones.error && <ErrorBox message={zones.error} onRetry={zones.reload} />}
      {zones.loading && !zones.data && <Loading />}
      {zones.data &&
        (zones.data.length === 0 ? (
          <div className="card">
            <Empty>Aucune zone pour l’instant. Commencez par une région, puis ajoutez ses communes et quartiers.</Empty>
          </div>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Type</th>
                  <th>Code DHIS2</th>
                  <th className="num">Femmes</th>
                  <th className="num">Agents</th>
                  <th>État</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {zones.data.map((z) => (
                  <tr key={z.id} className={z.actif ? undefined : 'row-muted'}>
                    <td className="nowrap">
                      <span style={{ paddingLeft: `${z.niveau * 22}px` }}>
                        {z.niveau > 0 && <span className="muted">└ </span>}
                        <strong>{z.nom}</strong>
                      </span>
                    </td>
                    <td>{TYPE_LABELS[z.type]}</td>
                    <td>{z.codeDhis2 ? <code>{z.codeDhis2}</code> : <span className="muted">—</span>}</td>
                    <td className="num">
                      {z.beneficiaires > 0 ? <Link to={`/indicateurs?zone=${z.id}`}>{z.beneficiaires}</Link> : 0}
                    </td>
                    <td className="num">{z.agents}</td>
                    <td>{z.actif ? <Badge tone="green">Active</Badge> : <Badge>Désactivée</Badge>}</td>
                    <td className="nowrap actions-cell">
                      {z.type !== 'structure' && (
                        <button type="button" className="btn btn-small" onClick={() => setEditing({ mode: 'create', parent: z })}>
                          + Sous-zone
                        </button>
                      )}
                      <button type="button" className="btn btn-small" onClick={() => setEditing({ mode: 'edit', zone: z })}>
                        Modifier
                      </button>
                      <button type="button" className="btn btn-small" onClick={() => toggle(z)}>
                        {z.actif ? 'Désactiver' : 'Réactiver'}
                      </button>
                      <button type="button" className="btn btn-small btn-ghost" onClick={() => remove(z)}>
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      <p className="muted small">
        Une zone désactivée n’est plus proposée mais garde ses comptes. Une zone ne peut être supprimée que si elle est vide.
        Les structures de santé (CSI, cases de santé, hôpitaux) se placent dans leur commune ou leur quartier ; aucun
        compte ne leur est rattaché. Le code DHIS2 relie la zone à l’unité d’organisation correspondante du DHIS2 national, pour l’export des
        indicateurs (page Indicateurs).
      </p>

      <Modal
        title={editing?.mode === 'edit' ? 'Modifier la zone' : editing?.parent ? `Nouvelle zone dans ${editing.parent.nom}` : 'Nouvelle région'}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <ZoneForm
            editing={editing}
            zones={zones.data ?? []}
            onDone={() => {
              setEditing(null);
              zones.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function ZoneForm({ editing, zones, onDone }: { editing: Editing; zones: AdminZone[]; onDone(): void }) {
  const zone = editing.mode === 'edit' ? editing.zone : null;
  const [nom, setNom] = useState(zone?.nom ?? '');
  const [type, setType] = useState<ZoneType>(
    zone?.type ?? (editing.mode === 'create' && editing.parent ? CHILD_TYPE[editing.parent.type] : 'region'),
  );
  const [parent, setParent] = useState(zone?.parent ?? (editing.mode === 'create' ? (editing.parent?.id ?? '') : ''));
  const [codeDhis2, setCodeDhis2] = useState(zone?.codeDhis2 ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      if (zone) {
        await api(`/admin/zones/${zone.id}`, {
          method: 'PATCH',
          body: { nom: nom.trim(), type, parent: parent || null, codeDhis2: codeDhis2.trim() || null },
        });
      } else {
        await api('/admin/zones', {
          method: 'POST',
          body: { nom: nom.trim(), type, ...(parent && { parent }), ...(codeDhis2.trim() && { codeDhis2: codeDhis2.trim() }) },
        });
      }
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error && <ErrorBox message={error} />}
      <div className="form-grid">
        <label className="field field-wide">
          <span>Nom *</span>
          <input value={nom} required maxLength={120} autoFocus onChange={(e) => setNom(e.target.value)} />
          {errors.nom && <small className="field-error">{errors.nom}</small>}
        </label>
        <label className="field">
          <span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as ZoneType)}>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Dans</span>
          <select value={parent} onChange={(e) => setParent(e.target.value)}>
            <option value="">— (niveau le plus haut)</option>
            {zones
              .filter((z) => z.id !== zone?.id && z.type !== 'structure')
              .map((z) => (
                <option key={z.id} value={z.id}>
                  {z.chemin}
                </option>
              ))}
          </select>
          {errors.parent && <small className="field-error">{errors.parent}</small>}
          {errors.type && <small className="field-error">{errors.type}</small>}
        </label>
        <label className="field field-wide">
          <span>Code DHIS2 (unité d’organisation)</span>
          <input
            value={codeDhis2}
            maxLength={50}
            placeholder="Fourni par le Ministère — laisser vide si inconnu"
            onChange={(e) => setCodeDhis2(e.target.value)}
          />
          {errors.codeDhis2 && <small className="field-error">{errors.codeDhis2}</small>}
        </label>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving || !nom.trim()}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
}
