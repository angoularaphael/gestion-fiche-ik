import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import { buildIkSheet } from '../../../lib/ik-generator';
import { parseIkRequest, helpMessage, summaryReply } from '../../../lib/ik-parse';
import { saveSheet } from '../../../lib/ik-storage';

function resolveRequest(body) {
  const month = Number(body.month);
  const year = Number(body.year);
  const hasStructured =
    Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(year) && year >= 2020;

  if (hasStructured) {
    const targetRaw = body.targetAmount;
    const targetAmount =
      targetRaw != null && targetRaw !== '' && !Number.isNaN(Number(targetRaw)) && Number(targetRaw) > 0
        ? Number(targetRaw)
        : null;
    return { year, month, targetAmount, intent: 'generate' };
  }

  const message = String(body.message || '').trim();
  if (!message) {
    return { error: 'Paramètres manquants (mois/année ou message).' };
  }
  return parseIkRequest(message);
}

export async function POST(request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = resolveRequest(body);

  if (parsed.error || parsed.intent === 'help') {
    return NextResponse.json({
      role: 'assistant',
      content: parsed.error ? `${parsed.error}\n\n${helpMessage()}` : helpMessage(),
    });
  }

  const isRegenerate = body.message && /regener|nouvelle proposition|autre proposition/i.test(body.message);
  const sheet = buildIkSheet({
    year: parsed.year,
    month: parsed.month,
    targetAmount: parsed.targetAmount,
  });

  const { id: sheetId } = await saveSheet(
    session.email,
    sheet,
    parsed.year,
    parsed.month,
    parsed.targetAmount
  );

  let reply = summaryReply(sheet, parsed.year, parsed.month, parsed.targetAmount);
  if (isRegenerate) {
    reply = reply.replace('générée', 'régénérée');
  }

  return NextResponse.json({
    role: 'assistant',
    content: reply,
    sheet: {
      id: sheetId,
      year: parsed.year,
      month: parsed.month,
      totalKm: sheet.totalKm,
      totalEur: sheet.totalEur,
      lineCount: sheet.lines.length,
      targetAmount: parsed.targetAmount ?? null,
      lines: sheet.lines,
    },
    pdfUrl: sheetId ? `/api/sheets/${sheetId}/pdf` : null,
    downloadBody: { sheet, year: parsed.year, month: parsed.month },
  });
}
