'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ActionButton from '../components/ActionButton';

const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export default function IkHistoryPanel({ refreshToken = 0, title = 'Historique des fiches' }) {
  const router = useRouter();
  const [history, setHistory] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingHistory, setDeletingHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [loaded, setLoaded] = useState(false);

  function refreshHistory() {
    fetch('/api/sheets')
      .then((r) => (r.ok ? r.json() : { sheets: [] }))
      .then((d) => {
        setHistory(d.sheets || []);
        setLoaded(true);
      })
      .catch(() => {
        setHistoryError('Impossible de charger l historique');
        setLoaded(true);
      });
  }

  useEffect(() => {
    refreshHistory();
  }, [refreshToken]);

  const visibleSelection = selectedIds.filter((id) => history.some((h) => h.id === id));
  const allSelected = history.length > 0 && visibleSelection.length === history.length;
  const showOwner = new Set(history.map((h) => h.user_email).filter(Boolean)).size > 1;

  function toggleSelected(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : history.map((h) => h.id));
  }

  function deleteSelected() {
    const n = visibleSelection.length;
    if (!n || !window.confirm(`Supprimer ${n} fiche${n > 1 ? 's' : ''} de l historique ?`)) return;
    deleteHistory('selection', { ids: visibleSelection });
  }

  function clearHistory() {
    if (!window.confirm('Vider tout l historique ?')) return;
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

  return (
    <section className="card ik-history-card">
      <div className="ik-history-head">
        <h2>{title}</h2>
        {history.length > 0 && (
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
        )}
      </div>
      {historyError && <p className="error">{historyError}</p>}
      {!loaded && <p className="field-hint">Chargement de l historique…</p>}
      {loaded && history.length === 0 && <p className="field-hint">Aucune fiche enregistrée pour le moment.</p>}
      {history.length > 0 && (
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
                <th>Km</th>
                <th>Total</th>
                {showOwner && <th>Compte</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="ik-history-check">
                    <input
                      type="checkbox"
                      aria-label={`Sélectionner ${MONTHS[h.month - 1]} ${h.year}`}
                      checked={selectedIds.includes(h.id)}
                      onChange={() => toggleSelected(h.id)}
                      disabled={deletingHistory !== null}
                    />
                  </td>
                  <td>{MONTHS[h.month - 1]}</td>
                  <td>{h.year}</td>
                  <td>{h.total_km}</td>
                  <td>{Number(h.total_eur).toFixed(2).replace('.', ',')} €</td>
                  {showOwner && <td>{h.user_email}</td>}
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
      )}
    </section>
  );
}
