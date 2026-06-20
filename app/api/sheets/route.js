import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import { listRecentSheets, clearSheetsForUser } from '../../../lib/ik-storage';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const sheets = await listRecentSheets(session.email);
  return NextResponse.json({ sheets });
}

export async function DELETE() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const result = await clearSheetsForUser(session.email);
  if (!result.persisted) {
    return NextResponse.json(
      { error: result.error || 'Impossible de vider l\'historique' },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true, deleted: result.deleted });
}
