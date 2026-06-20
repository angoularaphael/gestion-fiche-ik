import { NextResponse } from 'next/server';
import { createUser, deleteUser } from '../../../lib/auth';
import { getSession } from '../../../lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const session = await getSession();
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Corps de requête invalide' }, { status: 400 });
  }

  try {
    const user = await createUser(
      {
        email: body.email,
        password: String(body.password || ''),
        name: body.name,
        phone: body.phone,
      },
      session.role
    );
    return NextResponse.json({ success: true, user });
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Erreur création' }, { status: 400 });
  }
}

export async function DELETE(request) {
  const session = await getSession();
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const result = await deleteUser(body.email, session.email, session.role);
    return NextResponse.json({ success: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
