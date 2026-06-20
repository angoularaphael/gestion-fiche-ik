import PDFDocument from 'pdfkit';
import { monthHeaderLabel } from './ik-calendar.js';

function formatEuro(n) {
  return n.toFixed(2).replace('.', ',');
}

function formatRate(n) {
  return n.toFixed(3).replace('.', ',');
}

const MARGIN = 42;
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const TABLE_W = PAGE_W - MARGIN * 2;
const TABLE_RIGHT = MARGIN + TABLE_W;
const ROW_H = 14;
const HEADER_H = 16;
const META_ROW_H = ROW_H;
const FOOTER_ROWS_H = ROW_H * 2;
const SIGNATURE_H = 36;

/** 6 colonnes — aligné sur les fiches IK historiques */
const COLS = [
  { label: 'Date', w: 48, align: 'left' },
  { label: 'Objet', w: 168, align: 'left' },
  { label: 'Kms parcourus', w: 52, align: 'right' },
  { label: 'Prix', w: 36, align: 'right' },
  { label: 'total ind.kms', w: 104, align: 'right' },
  { label: 'Total à payer', w: TABLE_W - 48 - 168 - 52 - 36 - 104, align: 'right' },
];

function colX(index) {
  let x = MARGIN;
  for (let i = 0; i < index; i++) x += COLS[i].w;
  return x;
}

function cellText(doc, text, colIndex, y, { width, align, bold = false, ellipsis = false, fontSize = 7 } = {}) {
  const col = COLS[colIndex];
  const w = width ?? col.w - 4;
  const a = align ?? col.align;
  if (bold) doc.font('Helvetica-Bold');
  doc.fontSize(fontSize);
  doc.text(String(text ?? ''), colX(colIndex) + 2, y + 3, {
    width: w,
    height: ROW_H - 2,
    align: a,
    ellipsis,
    lineBreak: false,
  });
  if (bold) doc.font('Helvetica');
}

function drawHLine(doc, y) {
  doc.moveTo(MARGIN, y).lineTo(TABLE_RIGHT, y).stroke();
}

function drawVerticalBorders(doc, yTop, yBottom) {
  let x = MARGIN;
  doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
  for (const col of COLS) {
    x += col.w;
    doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
  }
}

function drawVehicleMetaRow(doc, sheet, y) {
  const { profile } = sheet;
  doc.fontSize(7);
  doc.text(`Véhicule utilisé : ${profile.vehicle}`, colX(0) + 2, y + 3, {
    width: COLS[0].w + COLS[1].w - 4,
    height: ROW_H - 2,
    align: 'left',
    lineBreak: false,
  });
  cellText(doc, 'Puissance fiscale:', 2, y, { align: 'right' });
  cellText(doc, `${profile.cv}CV`, 3, y);
  drawHLine(doc, y + ROW_H);
}

function drawTableHeader(doc, y) {
  doc.font('Helvetica-Bold').fontSize(7);
  cellText(doc, 'Date', 0, y);
  cellText(doc, 'Objet', 1, y, { align: 'left' });
  cellText(doc, 'Kms parcourus', 2, y);
  cellText(doc, 'Prix', 3, y);
  cellText(doc, 'total ind.kms', 4, y);
  cellText(doc, 'Total à payer', 5, y, { fontSize: 6.5 });
  doc.font('Helvetica');
  drawHLine(doc, y);
  drawHLine(doc, y + HEADER_H);
}

function drawDataRow(doc, line, y) {
  doc.fontSize(7);
  const amt = formatEuro(line.amount);
  cellText(doc, line.date, 0, y, { align: 'left' });
  cellText(doc, line.label, 1, y, { align: 'left', ellipsis: true });
  cellText(doc, String(line.kms), 2, y);
  cellText(doc, formatRate(line.rate), 3, y);
  cellText(doc, amt, 4, y);
  cellText(doc, amt, 5, y);
  drawHLine(doc, y + ROW_H);
}

function drawWideLeftRow(doc, y, { left = '', kms = '', prix = '', amt1 = '', amt2 = '', bold = false }) {
  doc.fontSize(7);
  if (bold) doc.font('Helvetica-Bold');
  if (left) {
    doc.text(left, colX(0) + 2, y + 3, {
      width: COLS[0].w + COLS[1].w - 4,
      height: ROW_H - 2,
      align: 'left',
      lineBreak: false,
    });
  }
  if (kms) cellText(doc, kms, 2, y, { bold });
  if (prix) cellText(doc, prix, 3, y, { bold });
  if (amt1) cellText(doc, amt1, 4, y, { bold });
  if (amt2) cellText(doc, amt2, 5, y, { bold });
  doc.font('Helvetica');
  drawHLine(doc, y + ROW_H);
}

function drawSheetFooterRows(doc, sheet, y) {
  const { profile, totalKm, totalEur } = sheet;
  const total = formatEuro(totalEur);

  drawWideLeftRow(doc, y, { prix: formatRate(profile.rate) });
  y += ROW_H;

  drawWideLeftRow(doc, y, {
    left: 'TOTAL GENERAL',
    kms: String(totalKm),
    amt1: total,
    amt2: total,
    bold: true,
  });
  y += ROW_H;

  return y;
}

function drawSignatureBlock(doc, y) {
  doc.fontSize(7);
  doc.text('NOM & PRENOM :', MARGIN, y + 6);
}

function drawPageHeader(doc, sheet, year, month) {
  const period = monthHeaderLabel(year, month);
  doc.font('Helvetica').fontSize(10).text(period, MARGIN, MARGIN, { width: TABLE_W, align: 'left' });
  doc.font('Helvetica-Bold').fontSize(11).text(sheet.profile.name, MARGIN, MARGIN + 14, { width: TABLE_W });
  doc.font('Helvetica');
  return MARGIN + 30;
}

/**
 * @param {object} sheet
 * @param {number} year
 * @param {number} month
 * @returns {Promise<Buffer>}
 */
export function buildIkPdf(sheet, year, month) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.lineWidth(0.5).strokeColor('#000000');

    let y = drawPageHeader(doc, sheet, year, month);
    const maxDataBottom = PAGE_H - MARGIN - FOOTER_ROWS_H - SIGNATURE_H;
    let pageTableTop = y;

    function beginTableAt(topY, sheetForMeta) {
      pageTableTop = topY;
      drawVehicleMetaRow(doc, sheetForMeta, topY);
      const headerY = topY + META_ROW_H;
      drawTableHeader(doc, headerY);
      return headerY + HEADER_H;
    }

    function closeTable(bottomY) {
      drawVerticalBorders(doc, pageTableTop, bottomY);
    }

    function newPage() {
      closeTable(y);
      doc.addPage();
      return beginTableAt(MARGIN, sheet);
    }

    y = beginTableAt(y, sheet);

    for (const line of sheet.lines) {
      if (y + ROW_H > maxDataBottom) {
        y = newPage();
      }
      drawDataRow(doc, line, y);
      y += ROW_H;
    }

    if (y + FOOTER_ROWS_H > PAGE_H - MARGIN - SIGNATURE_H) {
      y = newPage();
    }

    y = drawSheetFooterRows(doc, sheet, y);
    closeTable(y);
    drawSignatureBlock(doc, y + 4);

    doc.end();
  });
}
