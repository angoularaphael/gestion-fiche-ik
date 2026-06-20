import Link from 'next/link';
import { getSession } from '../../lib/session';
import IkGeneratorPanel from './IkGeneratorPanel';

export default async function AdminPage() {
  const session = await getSession();

  return (
    <div className="ik-admin-page">
      {session?.role === 'super_admin' ? (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <p style={{ margin: 0 }}>
            <strong>Super administrateur</strong>
            {' — '}
            <Link href="/admin/utilisateurs">Créer des accès fiches IK</Link>
          </p>
        </div>
      ) : null}
      <IkGeneratorPanel />
    </div>
  );
}
