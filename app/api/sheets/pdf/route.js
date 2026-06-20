import { NextResponse } from 'next/server';
import { getSession } from '../../../../lib/session';
import { buildIkPdf } from '../../../../lib/ik-pdf';
import { getProfile } from '../../../../lib/destinations';
import { ikPdfFilename } from '../../../../lib/ik-filename';

export async function POST(request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const { sheet, year, month } = await request.json();
  if (!sheet?.lines?.length || !year || !month) {
    return NextResponse.json({ error: 'Données invalides' }, { status: 400 });
  }

  sheet.profile = getProfile();
  const pdf = await buildIkPdf(sheet, year, month);
  const filename = ikPdfFilename(year, month);

  return new NextResponse(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
