import { NextResponse } from 'next/server';
import { getSession } from '../../../../../lib/session';
import { getSheetById } from '../../../../../lib/ik-storage';
import { buildIkPdf } from '../../../../../lib/ik-pdf';
import { getProfile } from '../../../../../lib/destinations';
import { ikPdfFilename } from '../../../../../lib/ik-filename';

export async function GET(_request, { params }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const record = await getSheetById(params.id, session.email, session.role);
  if (!record) {
    return NextResponse.json({ error: 'Fiche introuvable' }, { status: 404 });
  }

  const { header, sheet } = record;
  sheet.profile = getProfile();
  const pdf = await buildIkPdf(sheet, header.year, header.month);
  const filename = ikPdfFilename(header.year, header.month);

  return new NextResponse(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
