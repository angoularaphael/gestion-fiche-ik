import { NextResponse } from 'next/server';
import { getSession } from '../../../lib/session';
import { buildIkSheet } from '../../../lib/ik-generator';
import { parseIkRequest, helpMessage, summaryReply } from '../../../lib/ik-parse';
import { saveSheet } from '../../../lib/ik-storage';

export async function POST(request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const body = await request.json();
  const message = String(body.message || '').trim();
  if (!message) {
    return NextResponse.json({ error: 'Message vide' }, { status: 400 });
  }

  const parsed = parseIkRequest(message);

  if (parsed.intent === 'help' || parsed.error) {
    return NextResponse.json({
      role: 'assistant',
      content: parsed.error ? `${parsed.error}\n\n${helpMessage()}` : helpMessage(),
    });
  }

  const isRegenerate = /regener|nouvelle proposition|autre proposition/i.test(message);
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

  const reply = summaryReply(sheet, parsed.year, parsed.month, parsed.targetAmount);
  if (isRegenerate) {
    reply.replace('générée', 'régénérée');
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
      lines: sheet.lines.slice(0, 8),
    },
    pdfUrl: sheetId ? `/api/sheets/${sheetId}/pdf` : null,
    downloadBody: { sheet, year: parsed.year, month: parsed.month },
  });
}
