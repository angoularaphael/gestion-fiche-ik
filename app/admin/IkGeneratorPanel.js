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

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function recalcSheetFromLines(sheet, lines) {
  const rate = lines[0]?.rate ?? sheet?.lines?.[0]?.rate ?? 0.446;
  const normalized = lines.map((line) => {
    const kms = Number(line.kms);
    const lineRate = line.rate ?? rate;
    return {
      ...line,
      kms,
      rate: lineRate,
      amount: round2(kms * lineRate),
    };
  });
  const totalKm = round2(normalized.reduce((s, l) => s + l.kms, 0));
  const totalEur = round2(normalized.reduce((s, l) => s + l.amount, 0));
  return {
    ...sheet,
    lines: normalized,
    totalKm,
    totalEur,
    lineCount: normalized.length,
  };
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
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingHistory, setDeletingHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [editingRow, setEditingRow] = useState(null);
  const [draftLine, setDraftLine] = useState(null);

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

  const visibleSelection = selectedIds.filter((id) => history.some((h) => h.id === id));
  const allSelected = history.length > 0 && visibleSelection.length === history.length;

  function toggleSelected(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : history.map((h) => h.id));
  }

  function deleteSelected() {
    const n = visibleSelection.length;
    if (!n || !window.confirm(`Supprimer ${n} fiche${n > 1 ? 's' : ''} de l'historique ?`)) return;
    deleteHistory('selection', { ids: visibleSelection });
  }

  function clearHistory() {
    if (!window.confirm('Vider tout l\'historique ?')) return;
    deleteHistory('all', { all: true });
  }

  async function deleteHistory(mode, body) {
    setHistoryError('');
    setDeletingHistory(mode);
    try {
      const res = await fetch('/api/sheets', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');
      setSelectedIds([]);
      refreshHistory();
    } catch (e) {
      setHistoryError(e.message || 'Impossible de supprimer les fiches');
    } finally {
      setDeletingHistory(null);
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
      setEditingRow(null);
      setDraftLine(null);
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
    setEditingRow(null);
    setDraftLine(null);
  }

  function applySheetLines(lines) {
    setResult((prev) => {
      if (!prev?.sheet) return prev;
      const nextSheet = recalcSheetFromLines(prev.sheet, lines);
      const fullSheet = prev.downloadBody?.sheet
        ? recalcSheetFromLines(prev.downloadBody.sheet, lines)
        : nextSheet;
      return {
        ...prev,
        pdfUrl: null,
        sheet: nextSheet,
        downloadBody: prev.downloadBody
          ? { ...prev.downloadBody, sheet: fullSheet }
          : { sheet: fullSheet, year, month },
      };
    });
  }

  function startEditRow(index) {
    if (!result?.sheet?.lines?.[index]) return;
    setEditingRow(index);
    setDraftLine({ ...result.sheet.lines[index] });
  }

  function cancelEditRow() {
    setEditingRow(null);
    setDraftLine(null);
  }

  function commitEditRow() {
    if (editingRow == null || !draftLine || !result?.sheet?.lines) {
      cancelEditRow();
      return;
    }
    const kms = Number(draftLine.kms);
    if (!draftLine.date?.trim() || !draftLine.label?.trim() || !Number.isFinite(kms) || kms <= 0) {
      setError('Date, objet et kilomètres valides requis.');
      return;
    }
    const lines = result.sheet.lines.map((line, i) =>
      i === editingRow
        ? {
            ...line,
            date: draftLine.date.trim(),
            label: draftLine.label.trim(),
            kms,
          }
        : line
    );
    applySheetLines(lines);
    cancelEditRow();
    setError('');
  }

  function handleEditKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEditRow();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditRow();
    }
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
                      <p className="field-hint ik-edit-hint">Cliquez sur une ligne pour la modifier.</p>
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
                          {result.sheet.lines.map((line, j) => {
                            const isEditing = editingRow === j;
                            return (
                              <tr
                                key={j}
                                className={isEditing ? 'ik-row-editing' : 'ik-row-editable'}
                                onClick={() => !isEditing && startEditRow(j)}
                              >
                                {isEditing ? (
                                  <>
                                    <td>
                                      <input
                                        className="ik-row-input"
                                        value={draftLine?.date ?? ''}
                                        onChange={(e) =>
                                          setDraftLine((prev) => ({ ...prev, date: e.target.value }))
                                        }
                                        onKeyDown={handleEditKeyDown}
                                        onClick={(e) => e.stopPropagation()}
                                        autoFocus
                                      />
                                    </td>
                                    <td>
                                      <input
                                        className="ik-row-input"
                                        value={draftLine?.label ?? ''}
                                        onChange={(e) =>
                                          setDraftLine((prev) => ({ ...prev, label: e.target.value }))
                                        }
                                        onKeyDown={handleEditKeyDown}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                    </td>
                                    <td>
                                      <input
                                        className="ik-row-input ik-row-input--num"
                                        type="number"
                                        min={1}
                                        step={1}
                                        value={draftLine?.kms ?? ''}
                                        onChange={(e) =>
                                          setDraftLine((prev) => ({ ...prev, kms: e.target.value }))
                                        }
                                        onKeyDown={handleEditKeyDown}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                    </td>
                                    <td colSpan={2}>
                                      <div className="ik-row-edit-actions">
                                        <button
                                          type="button"
                                          className="btn sm"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            commitEditRow();
                                          }}
                                        >
                                          OK
                                        </button>
                                        <button
                                          type="button"
                                          className="btn ghost sm"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            cancelEditRow();
                                          }}
                                        >
                                          Annuler
                                        </button>
                                      </div>
                                    </td>
                                  </>
                                ) : (
                                  <>
                                    <td>{line.date}</td>
                                    <td>{line.label}</td>
                                    <td>{line.kms}</td>
                                    <td>{line.rate?.toFixed(3).replace('.', ',')}</td>
                                    <td>{line.amount?.toFixed(2).replace('.', ',')}</td>
                                  </>
                                )}
                              </tr>
                            );
                          })}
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
            <div className="ik-history-actions">
              <ActionButton
                type="button"
                className="btn sm danger"
                onClick={deleteSelected}
                loading={deletingHistory === 'selection'}
                disabled={!visibleSelection.length || deletingHistory !== null}
              >
                Supprimer la sélection ({visibleSelection.length})
              </ActionButton>
              <ActionButton
                type="button"
                className="btn ghost sm danger"
                onClick={clearHistory}
                loading={deletingHistory === 'all'}
                disabled={deletingHistory !== null}
              >
                Vider l&apos;historique
              </ActionButton>
            </div>
          </div>
          {historyError && <p className="error">{historyError}</p>}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th className="ik-history-check">
                    <input
                      type="checkbox"
                      aria-label="Tout sélectionner"
                      checked={allSelected}
                      onChange={toggleAll}
                      disabled={deletingHistory !== null}
                    />
                  </th>
                  <th>Mois</th>
                  <th>Année</th>
                  <th>Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="ik-history-check">
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${MONTHS[h.month - 1]?.label} ${h.year}`}
                        checked={selectedIds.includes(h.id)}
                        onChange={() => toggleSelected(h.id)}
                        disabled={deletingHistory !== null}
                      />
                    </td>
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
