'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ActionButton from '../components/ActionButton';

const SUGGESTIONS = [
  'Fiche IK de mai',
  'Fiche IK juin autour de 600 euros',
  'Génère octobre 2026',
  'Régénère une nouvelle proposition',
];

const MONTH_LABELS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function formatContent(text) {
  return text.replace(/\*\*(.+?)\*\*/g, '$1');
}

export default function IkChatPanel() {
  const router = useRouter();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Bonjour. Demandez une fiche IK par mois, par exemple « Fiche IK de mai » ou « juin autour de 600 euros ».',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    fetch('/api/sheets')
      .then((r) => (r.ok ? r.json() : { sheets: [] }))
      .then((d) => setHistory(d.sheets || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function downloadPdf(msg) {
    if (msg.pdfUrl) {
      window.open(msg.pdfUrl, '_blank');
      return;
    }
    if (!msg.downloadBody) return;
    const res = await fetch('/api/sheets/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg.downloadBody),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Fiche_IK_${msg.sheet?.month || 'mois'}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function sendMessage(text) {
    const message = (text || input).trim();
    if (!message || loading) return;

    setInput('');
    setMessages((m) => [...m, { role: 'user', content: message }]);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });

      if (res.status === 401) {
        router.push('/login');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: formatContent(data.content),
          sheet: data.sheet,
          pdfUrl: data.pdfUrl,
          downloadBody: data.downloadBody,
        },
      ]);

      if (data.sheet?.id) {
        fetch('/api/sheets')
          .then((r) => (r.ok ? r.json() : { sheets: [] }))
          .then((d) => setHistory(d.sheets || []))
          .catch(() => {});
      }
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: `Erreur : ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ik-chat-panel card">
      <header className="ik-chat-header">
        <div>
          <h1>Assistant Fiches IK</h1>
          <p className="page-subtitle">Guillaume CESSAC — barème voiture 0,446 €/km</p>
        </div>
      </header>

      {history.length > 0 && (
        <details className="ik-history-panel">
          <summary>Historique ({history.length})</summary>
          <ul className="ik-history-list">
            {history.map((h) => (
              <li key={h.id}>
                {MONTH_LABELS[h.month - 1]} {h.year} — {Number(h.total_eur).toFixed(2).replace('.', ',')} €
                {' · '}
                <a href={`/api/sheets/${h.id}/pdf`} target="_blank" rel="noreferrer">
                  PDF
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="ik-chat-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`ik-msg ik-msg-${msg.role}`}>
            {msg.content}
            {msg.sheet && (
              <div className="ik-sheet-preview">
                <strong>Aperçu</strong> ({msg.sheet.lineCount} lignes)
                {msg.sheet.lines?.length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Objet</th>
                          <th>Km</th>
                          <th>€</th>
                        </tr>
                      </thead>
                      <tbody>
                        {msg.sheet.lines.map((line, j) => (
                          <tr key={j}>
                            <td>{line.date}</td>
                            <td>{line.label}</td>
                            <td>{line.kms}</td>
                            <td>{line.amount?.toFixed(2).replace('.', ',')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {(msg.pdfUrl || msg.downloadBody) && (
                  <div className="ik-chat-actions">
                    <ActionButton type="button" className="btn" onClick={() => downloadPdf(msg)}>
                      Télécharger PDF
                    </ActionButton>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="ik-msg ik-msg-assistant">Génération en cours…</div>}
        <div ref={bottomRef} />
      </div>

      <div className="ik-chat-suggestions">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" className="chip" onClick={() => sendMessage(s)} disabled={loading}>
            {s}
          </button>
        ))}
      </div>

      <form
        className="ik-chat-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex. Fiche IK de mai autour de 600 euros"
          disabled={loading}
        />
        <ActionButton type="submit" className="btn" disabled={loading || !input.trim()} loading={loading}>
          Envoyer
        </ActionButton>
      </form>
    </div>
  );
}
