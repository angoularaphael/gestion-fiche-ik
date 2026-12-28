import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import { listRecentSheets, softDeleteSheets } from '../../../lib/ik-storage';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const sheets = await listRecentSheets(session.email, 100, session.role);
  return NextResponse.json({ sheets });
}

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Corps { ids: [...] } pour une sélection, ou { all: true } pour tout l'historique. */
export async function DELETE(request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const ids = body?.ids;
  const validIds = Array.isArray(ids) && ids.length > 0 && ids.every((id) => UUID_RE.test(id));
  if (!validIds && !(body?.all === true && ids === undefined)) {
    return NextResponse.json({ error: 'Aucune fiche valide sélectionnée' }, { status: 400 });
  }

  const result = await softDeleteSheets(session.email, validIds ? ids : null, session.role);
  if (!result.persisted) {
    return NextResponse.json(
      { error: result.error || 'Impossible de supprimer les fiches' },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true, deleted: result.deleted });
}
