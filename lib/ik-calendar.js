import Holidays from 'date-holidays';

const hd = new Holidays('FR');

/**
 * @param {number} year
 * @param {number} month 1-12
 * @returns {Date[]}
 */
export function getWorkingDays(year, month) {
  const days = [];
  const d = new Date(year, month - 1, 1);
  while (d.getMonth() === month - 1) {
    const dow = d.getDay();
    const isSunday = dow === 0;
    const holiday = hd.isHoliday(d);
    if (!isSunday && !holiday) {
      days.push(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
    }
    d.setDate(d.getDate() + 1);
  }
  return days;
}

export function formatDateFr(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

const MONTH_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];

export function monthHeaderLabel(year, month) {
  const yy = String(year).slice(-2);
  return `${MONTH_SHORT[month - 1]}-${yy}`;
}
