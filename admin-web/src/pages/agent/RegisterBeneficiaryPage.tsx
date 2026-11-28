import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { api, ApiError, errorMessage } from '../../api/client';
import type { RegisteredBeneficiary } from '../../api/types';
import { TemporaryPassword } from '../../components/accounts';
import { FREE_TEXT, ZoneSelect } from '../../components/ZoneSelect';
import { ErrorBox, PageHeader } from '../../components/ui';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Inscription sur le terrain : l'agent crée le compte d'une femme qu'il
 * rencontre, avec son accord (oral ou fiche signée), et lui remet un mot de
 * passe provisoire pour l'application.
 */
export function RegisterBeneficiaryPage() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [secteur, setSecteur] = useState('');
  const [zone, setZone] = useState('');
  const [accord, setAccord] = useState(false);
  const [mode, setMode] = useState<'oral' | 'ecrit'>('oral');
  const [reference, setReference] = useState('');
  const [partage, setPartage] = useState(false);
  const [enceinte, setEnceinte] = useState(false);
  const [ddr, setDdr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<RegisteredBeneficiary | null>(null);

  function reset() {
    setName('');
    setPhone('');
    setBirthDate('');
    setSecteur('');
    setZone('');
    setAccord(false);
    setMode('oral');
    setReference('');
    setPartage(false);
    setEnceinte(false);
    setDdr('');
    setErrors({});
    setError(null);
    setCreated(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setErrors({});
    try {
      const result = await api<RegisteredBeneficiary>('/relais/beneficiaires', {
        method: 'POST',
        body: {
          name: name.trim(),
          phone: phone.trim(),
          ...(birthDate && { birthDate }),
          ...(zone && zone !== FREE_TEXT && { zone }),
          ...(zone === FREE_TEXT && secteur.trim() && { secteur: secteur.trim() }),
          accordInscription: accord,
          modeConsentement: mode,
          ...(mode === 'ecrit' && reference.trim() && { referenceConsentement: reference.trim() }),
          partageRelais: partage,
          ...(partage && enceinte && ddr && { ddr }),
        },
      });
      setCreated(result);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (created) {
    const b = created.beneficiaire;
    return (
      <>
        <PageHeader title="Femme inscrite" />
        <section className="card">
          <div className="notice notice-success" role="status">
            <span>
              Le compte de <strong>{b.name}</strong> est créé et vous est rattaché.
            </span>
          </div>
          <TemporaryPassword name={b.name} login={b.phone} password={created.temporaryPassword} />
          <p className="muted small">
            Elle installe l’application « Lahiyar Ouwa Da Yaro », se connecte avec son numéro et ce mot de passe, puis
            choisit le sien. Aidez-la si besoin.
          </p>
          <div className="form-actions">
            <button type="button" className="btn" onClick={reset}>
              Inscrire une autre femme
            </button>
            <Link to={`/beneficiaires/${b.id}`} className="btn btn-primary">
              Voir sa fiche
            </Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Inscrire une femme" subtitle="Créez son compte avec son accord ; elle vous sera rattachée." />
      <form className="card" onSubmit={onSubmit} noValidate>
        {error && <ErrorBox message={error} />}

        <h2 className="section-title">Identité</h2>
        <div className="form-grid">
          <label className="field field-wide">
            <span>Nom complet *</span>
            <input value={name} required maxLength={100} autoFocus onChange={(e) => setName(e.target.value)} />
            {errors.name && <small className="field-error">{errors.name}</small>}
          </label>
          <label className="field">
            <span>Téléphone *</span>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              required
              placeholder="90 12 34 56"
              onChange={(e) => setPhone(e.target.value)}
            />
            <small className="hint">Son identifiant de connexion dans l’application.</small>
            {errors.phone && <small className="field-error">{errors.phone}</small>}
          </label>
          <label className="field">
            <span>Date de naissance (facultatif)</span>
            <input type="date" value={birthDate} max={today()} onChange={(e) => setBirthDate(e.target.value)} />
            {errors.birthDate && <small className="field-error">{errors.birthDate}</small>}
          </label>
          <label className="field field-wide">
            <span>Lieu de résidence (facultatif)</span>
            <ZoneSelect endpoint="/relais/zones" value={zone} onChange={setZone} allowFreeText emptyLabel="Choisir…" />
            {errors.zone && <small className="field-error">{errors.zone}</small>}
          </label>
          {zone === FREE_TEXT && (
            <label className="field field-wide">
              <span>Quartier ou village</span>
              <input
                value={secteur}
                maxLength={120}
                placeholder="Quartier, village"
                onChange={(e) => setSecteur(e.target.value)}
              />
              {errors.secteur && <small className="field-error">{errors.secteur}</small>}
            </label>
          )}
        </div>

        <h2 className="section-title">Son accord</h2>
        <p className="muted small">
          Expliquez-lui ce que fait l’application et ce que vous verrez. Elle peut refuser le partage et changer d’avis
          à tout moment dans l’application.
        </p>
        <label className="check">
          <input type="checkbox" checked={accord} onChange={(e) => setAccord(e.target.checked)} />
          <span>
            Elle accepte que je crée son compte *
            <small className="muted">Son nom et son numéro sont enregistrés pour lui envoyer conseils et rappels.</small>
          </span>
        </label>
        {errors.accordInscription && <small className="field-error">{errors.accordInscription}</small>}

        <label className="check">
          <input type="checkbox" checked={partage} onChange={(e) => setPartage(e.target.checked)} />
          <span>
            Elle accepte que je voie son suivi
            <small className="muted">
              Grossesse, méthode de planification familiale et rendez-vous, pour pouvoir la relancer. Sans cet accord,
              vous ne verrez que son nom, son numéro et ses alertes.
            </small>
          </span>
        </label>

        <div className="form-grid">
          <label className="field">
            <span>Comment a-t-elle donné son accord ? *</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as 'oral' | 'ecrit')}>
              <option value="oral">Oralement, devant moi</option>
              <option value="ecrit">Fiche de consentement signée</option>
            </select>
            {errors.modeConsentement && <small className="field-error">{errors.modeConsentement}</small>}
          </label>
          {mode === 'ecrit' && (
            <label className="field">
              <span>N° de la fiche (facultatif)</span>
              <input value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} />
              {errors.referenceConsentement && <small className="field-error">{errors.referenceConsentement}</small>}
            </label>
          )}
        </div>

        {partage && (
          <>
            <h2 className="section-title">Grossesse (facultatif)</h2>
            <label className="check">
              <input type="checkbox" checked={enceinte} onChange={(e) => setEnceinte(e.target.checked)} />
              <span>Elle est enceinte</span>
            </label>
            {enceinte && (
              <div className="form-grid">
                <label className="field">
                  <span>Premier jour des dernières règles</span>
                  <input type="date" value={ddr} max={today()} onChange={(e) => setDdr(e.target.value)} />
                  <small className="hint">Sert à calculer le terme et le calendrier des CPN.</small>
                  {errors.ddr && <small className="field-error">{errors.ddr}</small>}
                </label>
              </div>
            )}
          </>
        )}

        <div className="form-actions">
          <Link to="/beneficiaires" className="btn">
            Annuler
          </Link>
          <button type="submit" className="btn btn-primary" disabled={saving || !accord}>
            {saving ? 'Inscription…' : 'Inscrire'}
          </button>
        </div>
      </form>
    </>
  );
}
