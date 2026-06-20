import { NextResponse } from 'next/server';
import { getSession } from '../../../../../lib/session';
import { getSheetById } from '../../../../../lib/ik-storage';
import { buildIkPdf } from '../../../../../lib/ik-pdf';
import { getProfile } from '../../../../../lib/destinations';

const MONTH_NAMES = [
  'janvier',
  'fevrier',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'aout',
  'septembre',
  'octobre',
  'novembre',
  'decembre',
];

export async function GET(_request, { params }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const record = await getSheetById(params.id, session.email);
  if (!record) {
    return NextResponse.json({ error: 'Fiche introuvable' }, { status: 404 });
  }

  const { header, sheet } = record;
  sheet.profile = getProfile();
  const pdf = await buildIkPdf(sheet, header.year, header.month);
  const filename = `Fiche_IK_CESSAC_${MONTH_NAMES[header.month - 1]}_${header.year}.pdf`;

  return new NextResponse(pdf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
