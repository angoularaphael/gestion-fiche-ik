import PDFDocument from 'pdfkit';
import { monthHeaderLabel } from './ik-calendar.js';

function formatEuro(n) {
  return n.toFixed(2).replace('.', ',');
}

function formatRate(n) {
  return n.toFixed(3).replace('.', ',');
}

/**
 * @param {object} sheet
 * @param {number} year
 * @param {number} month
 * @returns {Promise<Buffer>}
 */
export function buildIkPdf(sheet, year, month) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { profile, lines, totalKm, totalEur } = sheet;
    const header = monthHeaderLabel(year, month);

    doc.fontSize(11).text(header, { align: 'left' });
    doc.moveDown(0.3);
    doc.fontSize(12).font('Helvetica-Bold').text(profile.name);
    doc.font('Helvetica');
    doc.moveDown(0.8);

    const colX = [40, 110, 310, 390, 440, 500];
    const headers = ['Date', 'Objet', 'Kms parcourus', 'Prix', 'total ind.kms', ''];

    doc.fontSize(8).font('Helvetica-Bold');
    headers.forEach((h, i) => {
      if (h) doc.text(h, colX[i], doc.y, { width: colX[i + 1] - colX[i] - 4, continued: false });
    });
    let y = doc.y + 14;
    doc.font('Helvetica');

    for (const line of lines) {
      if (y > 720) {
        doc.addPage();
        y = 50;
      }
      doc.fontSize(8);
      doc.text(line.date, colX[0], y, { width: 65 });
      doc.text(line.label, colX[1], y, { width: 195 });
      doc.text(String(line.kms), colX[2], y, { width: 75, align: 'right' });
      doc.text(formatRate(line.rate), colX[3], y, { width: 45, align: 'right' });
      doc.text(formatEuro(line.amount), colX[4], y, { width: 55, align: 'right' });
      doc.text(formatEuro(line.amount), colX[5], y, { width: 55, align: 'right' });
      y += 14;
    }

    y += 10;
    doc.text(formatRate(profile.rate), colX[3], y);
    y += 20;

    doc.text(`${profile.vehicle}`, colX[0], y);
    doc.text(`Puissance fiscale:`, colX[2], y);
    doc.text(`${profile.cv}CV`, colX[3], y);
    y += 16;

    doc.font('Helvetica-Bold');
    doc.text('TOTAL GENERAL', colX[0], y);
    doc.text(String(totalKm), colX[2], y, { width: 75, align: 'right' });
    doc.text(formatEuro(totalEur), colX[4], y, { width: 55, align: 'right' });
    doc.text(formatEuro(totalEur), colX[5], y, { width: 55, align: 'right' });
    doc.font('Helvetica');
    y += 20;

    doc.text('NOM & PRENOM :', colX[0], y);
    y += 14;
    doc.text('Véhicule utilisé :', colX[0], y);

    doc.end();
  });
}
