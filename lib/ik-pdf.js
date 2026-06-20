import PDFDocument from 'pdfkit';
import { monthHeaderLabel } from './ik-calendar.js';

function formatEuro(n) {
  return n.toFixed(2).replace('.', ',');
}

function formatRate(n) {
  return n.toFixed(3).replace('.', ',');
}

const MARGIN = 36;
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const TABLE_W = PAGE_W - MARGIN * 2;
const ROW_H = 16;
const HEADER_H = 18;

const COLS = [
  { key: 'date', label: 'Date', w: 72, align: 'left' },
  { key: 'label', label: 'Objet', w: 198, align: 'left' },
  { key: 'kms', label: 'Kms parcourus', w: 72, align: 'right' },
  { key: 'rate', label: 'Prix', w: 52, align: 'right' },
  { key: 'amount1', label: 'total ind.kms', w: 58, align: 'right' },
  { key: 'amount2', label: '', w: 58, align: 'right' },
];

function colX(index) {
  let x = MARGIN;
  for (let i = 0; i < index; i++) x += COLS[i].w;
  return x;
}

function drawHLine(doc, y, x1 = MARGIN, x2 = MARGIN + TABLE_W) {
  doc.moveTo(x1, y).lineTo(x2, y).stroke();
}

function drawTableHeader(doc, y) {
  doc.font('Helvetica-Bold').fontSize(8);
  let x = MARGIN;
  for (const col of COLS) {
    if (col.label) {
      doc.text(col.label, x + 3, y + 4, { width: col.w - 6, align: col.align });
    }
    x += col.w;
  }
  doc.font('Helvetica');
  drawHLine(doc, y);
  drawHLine(doc, y + HEADER_H);
}

function drawTableRow(doc, line, y) {
  doc.fontSize(8);
  const cells = [
    line.date,
    line.label,
    String(line.kms),
    formatRate(line.rate),
    formatEuro(line.amount),
    formatEuro(line.amount),
  ];
  for (let i = 0; i < COLS.length; i++) {
    const col = COLS[i];
    doc.text(cells[i], colX(i) + 3, y + 3, { width: col.w - 6, align: col.align });
  }
  drawHLine(doc, y + ROW_H);
}

function drawVerticalBorders(doc, yTop, yBottom) {
  let x = MARGIN;
  doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
  for (const col of COLS) {
    x += col.w;
    doc.moveTo(x, yTop).lineTo(x, yBottom).stroke();
  }
}

function drawFooter(doc, sheet, year, month, startY) {
  const { profile, totalKm, totalEur } = sheet;
  let y = startY + 8;

  doc.fontSize(8);
  doc.text(formatRate(profile.rate), colX(3) + 3, y, { width: COLS[3].w - 6, align: 'right' });
  y += 18;

  doc.text(profile.vehicle, colX(0) + 3, y, { width: COLS[0].w + COLS[1].w - 6 });
  doc.text('Puissance fiscale:', colX(2) + 3, y, { width: COLS[2].w - 6, align: 'right' });
  doc.text(`${profile.cv}CV`, colX(3) + 3, y, { width: COLS[3].w - 6, align: 'right' });
  y += 16;

  doc.font('Helvetica-Bold');
  doc.text('TOTAL GENERAL', colX(0) + 3, y, { width: COLS[0].w + COLS[1].w - 6 });
  doc.text(String(totalKm), colX(2) + 3, y, { width: COLS[2].w - 6, align: 'right' });
  doc.text(formatEuro(totalEur), colX(4) + 3, y, { width: COLS[4].w - 6, align: 'right' });
  doc.text(formatEuro(totalEur), colX(5) + 3, y, { width: COLS[5].w - 6, align: 'right' });
  doc.font('Helvetica');
  y += 22;

  doc.text('NOM & PRENOM :', colX(0) + 3, y);
  y += 14;
  doc.text('Véhicule utilisé :', colX(0) + 3, y);

  return y;
}

/**
 * @param {object} sheet
 * @param {number} year
 * @param {number} month
 * @returns {Promise<Buffer>}
 */
export function buildIkPdf(sheet, year, month) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: MARGIN });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.lineWidth(0.5).strokeColor('#000000');

    const header = monthHeaderLabel(year, month);
    doc.fontSize(11).text(header, MARGIN, MARGIN, { align: 'left' });
    doc.moveDown(0.2);
    doc.fontSize(12).font('Helvetica-Bold').text(sheet.profile.name, MARGIN);
    doc.font('Helvetica');
    doc.moveDown(0.6);

    let y = doc.y;
    const footerReserve = 100;
    const maxTableBottom = PAGE_H - MARGIN - footerReserve;
    let tableTop = y;
    let pageTableTop = y;

    function closeTableSegment(bottomY) {
      drawVerticalBorders(doc, pageTableTop, bottomY);
    }

    function startNewPage() {
      closeTableSegment(y);
      doc.addPage();
      y = MARGIN;
      pageTableTop = y;
      drawTableHeader(doc, y);
      y += HEADER_H;
    }

    drawTableHeader(doc, y);
    y += HEADER_H;
    tableTop = y - HEADER_H;
    pageTableTop = tableTop;

    for (const line of sheet.lines) {
      if (y + ROW_H > maxTableBottom) {
        startNewPage();
      }
      drawTableRow(doc, line, y);
      y += ROW_H;
    }

    closeTableSegment(y);
    drawFooter(doc, sheet, year, month, y);

    doc.end();
  });
}
