import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import { listRecentSheets } from '../../../lib/ik-storage';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const sheets = await listRecentSheets(session.email);
  return NextResponse.json({ sheets });
}
