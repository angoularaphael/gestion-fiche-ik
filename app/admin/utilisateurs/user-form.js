'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ActionButton from '../../components/ActionButton';
import { useSingleAction } from '../../../lib/useSingleAction';
import { parseApiJson } from '../../../lib/apiJson';

function generatePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let p = '';
  for (let i = 0; i < 12; i += 1) p += chars[Math.floor(Math.random() * chars.length)];
  return p;
}

export default function UserForm() {
  const router = useRouter();
  const { run, pending: saving } = useSingleAction();
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [created, setCreated] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    if (saving) return;

    setError('');
    setCreated(null);
    const fd = new FormData(e.target);
    const payload = {
      email: fd.get('email'),
      password: fd.get('password'),
      name: fd.get('name'),
    };

    await run(async () => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseApiJson(res);
      if (!res.ok) throw new Error(data.error || 'Erreur');

      setCreated({
        email: data.user.email,
        name: data.user.name,
        password: payload.password,
      });
      setPassword('');
      e.target.reset();
      router.refresh();
    }).catch((err) => setError(err.message));
  }

  return (
    <div className="admin-users-layout">
      <form className={`card ${saving ? 'form-locked' : ''}`} onSubmit={onSubmit}>
        <h2>Ajouter un administrateur</h2>

        <div className="form-field">
          <label htmlFor="user-email">Email</label>
          <input id="user-email" name="email" type="email" required placeholder="client@exemple.fr" />
        </div>

        <div className="form-field">
          <label htmlFor="user-name">Nom</label>
          <input id="user-name" name="name" type="text" placeholder="Prénom Nom" />
        </div>

        <div className="form-field">
          <label htmlFor="user-password">Mot de passe (min. 8)</label>
          <div className="password-field">
            <input
              id="user-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <button type="button" className="btn ghost sm" onClick={() => setShowPassword((v) => !v)}>
              {showPassword ? 'Masquer' : 'Voir'}
            </button>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setPassword(generatePassword());
                setShowPassword(true);
              }}
            >
              Générer
            </button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}
        <ActionButton type="submit" className="btn" loading={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </ActionButton>
      </form>

      {created && (
        <aside className="card credentials-created">
          <h3>Accès créé</h3>
          <dl className="credentials-dl">
            <dt>Email</dt>
            <dd>{created.email}</dd>
            <dt>Mot de passe</dt>
            <dd>
              <code className="password-reveal">{created.password}</code>
            </dd>
            {created.name ? (
              <>
                <dt>Nom</dt>
                <dd>{created.name}</dd>
              </>
            ) : null}
          </dl>
          <button type="button" className="btn ghost sm" onClick={() => setCreated(null)}>
            Fermer
          </button>
        </aside>
      )}
    </div>
  );
}
