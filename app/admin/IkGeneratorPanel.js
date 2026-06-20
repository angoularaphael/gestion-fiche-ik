'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ActionButton from '../components/ActionButton';
import { ikPdfFilename } from '../../lib/ik-filename';

const MONTHS = [
  { value: 1, label: 'Janvier' },
  { value: 2, label: 'Février' },
  { value: 3, label: 'Mars' },
  { value: 4, label: 'Avril' },
  { value: 5, label: 'Mai' },
  { value: 6, label: 'Juin' },
  { value: 7, label: 'Juillet' },
  { value: 8, label: 'Août' },
  { value: 9, label: 'Septembre' },
  { value: 10, label: 'Octobre' },
  { value: 11, label: 'Novembre' },
  { value: 12, label: 'Décembre' },
];

function formatContent(text) {
  return text.replace(/\*\*(.+?)\*\*/g, '$1');
}

function defaultYearMonth() {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
}

export default function IkGeneratorPanel() {
  const router = useRouter();
  const defaults = defaultYearMonth();
  const [month, setMonth] = useState(defaults.month);
  const [year, setYear] = useState(defaults.year);
  const [targetAmount, setTargetAmount] = useState('');
  const [freeText, setFreeText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [history, setHistory] = useState([]);
  const [clearingHistory, setClearingHistory] = useState(false);

  useEffect(() => {
    fetch('/api/sheets')
      .then((r) => (r.ok ? r.json() : { sheets: [] }))
      .then((d) => setHistory(d.sheets || []))
      .catch(() => {});
  }, []);

  function refreshHistory() {
    fetch('/api/sheets')
      .then((r) => (r.ok ? r.json() : { sheets: [] }))
      .then((d) => setHistory(d.sheets || []))
      .catch(() => {});
  }

  async function clearHistory() {
    if (!window.confirm('Vider tout l\'historique de téléchargement ? Cette action est irréversible.')) {
      return;
    }
    setClearingHistory(true);
    try {
      const res = await fetch('/api/sheets', { method: 'DELETE' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setHistory([]);
    } catch (e) {
      setError(e.message || 'Impossible de vider l\'historique');
    } finally {
      setClearingHistory(false);
    }
  }

  async function callApi(body) {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');
      if (!data.sheet) {
        setError(data.content || 'Demande incomplète.');
        return;
      }
      setResult({
        content: formatContent(data.content),
        sheet: data.sheet,
        pdfUrl: data.pdfUrl,
        downloadBody: data.downloadBody,
      });
      setLastRequest(body);
      refreshHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function generateFromForm() {
    callApi({
      year,
      month,
      targetAmount: targetAmount ? Number(targetAmount) : null,
    });
  }

  function generateFromText() {
    const text = freeText.trim();
    if (!text) {
      setError('Saisissez une demande en texte libre.');
      return;
    }
    callApi({ message: text });
  }

  function resetAll() {
    const d = defaultYearMonth();
    setMonth(d.month);
    setYear(d.year);
    setTargetAmount('');
    setFreeText('');
    setResult(null);
    setLastRequest(null);
    setError('');
  }

  async function downloadPdf() {
    if (!result) return;
    const fileMonth = result.sheet?.month ?? month;
    const fileYear = result.sheet?.year ?? year;
    if (result.pdfUrl) {
      window.open(result.pdfUrl, '_blank');
      return;
    }
    if (!result.downloadBody) return;
    const res = await fetch('/api/sheets/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result.downloadBody),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = ikPdfFilename(fileYear, fileMonth);
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="ik-generator">
      <header className="ik-generator-hero">
        <div>
          <p className="ik-generator-eyebrow">Guillaume CESSAC</p>
          <h1>Générer une fiche IK</h1>
          <p className="ik-generator-lead">Barème voiture 7 CV — 0,446 €/km · jours ouvrés uniquement</p>
        </div>
        <div className="ik-generator-stat">
          <span>Trajets</span>
          <strong>19 modèles</strong>
        </div>
      </header>

      <div className="ik-generator-grid">
        <div className="ik-generator-sidebar">
          <section className="ik-generator-form card">
            <div className="ik-section-head">
              <h2>Paramètres du mois</h2>
              <button type="button" className="btn ghost sm ik-reset-btn" onClick={resetAll} disabled={loading}>
                Réinitialiser
              </button>
            </div>
            <div className="ik-form-row">
              <div className="form-field">
                <label htmlFor="ik-month">Mois</label>
                <select id="ik-month" value={month} onChange={(e) => setMonth(Number(e.target.value))} disabled={loading}>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="ik-year">Année</label>
                <input
                  id="ik-year"
                  type="number"
                  min={2020}
                  max={2035}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  disabled={loading}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="ik-target">Montant cible (optionnel)</label>
              <div className="ik-input-suffix">
                <input
                  id="ik-target"
                  type="number"
                  min={100}
                  max={5000}
                  placeholder="ex. 600"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  disabled={loading}
                />
                <span>€</span>
              </div>
              <p className="field-hint">Laissez vide pour un mois standard (~1 000–1 500 €)</p>
            </div>

            <ActionButton type="button" className="btn ik-generate-btn" loading={loading} onClick={generateFromForm}>
              {loading ? 'Génération…' : 'Générer la fiche'}
            </ActionButton>
          </section>

          <section className="ik-generator-freetext card">
            <h2>Demande en texte libre</h2>
            <p className="field-hint ik-freetext-hint">
              Formulez une demande complète (mois, année, montant). Indépendant des paramètres ci-dessus.
            </p>
            <div className="form-field">
              <label htmlFor="ik-free">Votre demande</label>
              <textarea
                id="ik-free"
                rows={3}
                placeholder="Ex. Fiche IK octobre 2026 autour de 800 euros"
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                disabled={loading}
              />
            </div>
            <ActionButton
              type="button"
              className="btn ghost ik-freetext-btn"
              loading={loading}
              onClick={generateFromText}
              disabled={!freeText.trim()}
            >
              Générer depuis le texte
            </ActionButton>
          </section>

          {error && <p className="error ik-form-error">{error}</p>}
        </div>

        <section className="ik-generator-result card">
          <h2>Résultat</h2>
          {!result && !loading && (
            <div className="ik-result-empty">
              <p>Choisissez un mois et cliquez sur <strong>Générer la fiche</strong>.</p>
              <p className="muted">Une nouvelle proposition aléatoire sera créée à chaque génération.</p>
            </div>
          )}
          {loading && <p className="ik-result-loading">Composition des déplacements…</p>}
          {result && !loading && (
            <>
              <div className="ik-result-summary">{result.content}</div>
              {result.sheet && (
                <div className="ik-sheet-preview">
                  <div className="ik-result-metrics">
                    <div>
                      <span>Lignes</span>
                      <strong>{result.sheet.lineCount}</strong>
                    </div>
                    <div>
                      <span>Kilomètres</span>
                      <strong>{result.sheet.totalKm}</strong>
                    </div>
                    <div>
                      <span>Total</span>
                      <strong>{Number(result.sheet.totalEur).toFixed(2).replace('.', ',')} €</strong>
                    </div>
                  </div>
                  {result.sheet.lines?.length > 0 && (
                    <div className="table-wrap ik-preview-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Objet</th>
                            <th>Kms parcourus</th>
                            <th>Prix</th>
                            <th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.sheet.lines.map((line, j) => (
                            <tr key={j}>
                              <td>{line.date}</td>
                              <td>{line.label}</td>
                              <td>{line.kms}</td>
                              <td>{line.rate?.toFixed(3).replace('.', ',')}</td>
                              <td>{line.amount?.toFixed(2).replace('.', ',')}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="ik-result-actions">
                    <ActionButton type="button" className="btn" onClick={downloadPdf}>
                      Télécharger PDF
                    </ActionButton>
                    <ActionButton
                      type="button"
                      className="btn ghost"
                      onClick={() => lastRequest && callApi(lastRequest)}
                      loading={loading}
                      disabled={!lastRequest}
                    >
                      Nouvelle proposition
                    </ActionButton>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {history.length > 0 && (
        <section className="card ik-history-card">
          <div className="ik-history-head">
            <h2>Historique récent</h2>
            <ActionButton
              type="button"
              className="btn ghost sm danger"
              onClick={clearHistory}
              loading={clearingHistory}
            >
              Vider l&apos;historique
            </ActionButton>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mois</th>
                  <th>Année</th>
                  <th>Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{MONTHS[h.month - 1]?.label}</td>
                    <td>{h.year}</td>
                    <td>{Number(h.total_eur).toFixed(2).replace('.', ',')} €</td>
                    <td>
                      <a className="btn ghost sm" href={`/api/sheets/${h.id}/pdf`} target="_blank" rel="noreferrer">
                        PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
