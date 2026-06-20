import { getSupabase, isSupabaseConfigured } from './supabase';

function parseFrDate(dateStr) {
  const [d, m, y] = dateStr.split('/').map(Number);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export async function saveSheet(userEmail, sheet, year, month, targetAmount) {
  if (!isSupabaseConfigured()) return { id: null, persisted: false };
  try {
    const sb = getSupabase();

  const { data: header, error: hErr } = await sb
    .from('ik_sheets')
    .insert({
      user_email: userEmail,
      year,
      month,
      target_amount: targetAmount ?? null,
      total_km: sheet.totalKm,
      total_eur: sheet.totalEur,
    })
    .select('id')
    .single();

  if (hErr || !header) {
    console.error('ik_sheets insert:', hErr);
    return { id: null, persisted: false };
  }

  const rows = sheet.lines.map((line, i) => ({
    sheet_id: header.id,
    line_date: parseFrDate(line.date),
    label: line.label,
    kms: line.kms,
    rate: line.rate,
    amount: line.amount,
    sort_order: i,
  }));

  const { error: lErr } = await sb.from('ik_sheet_lines').insert(rows);
  if (lErr) console.error('ik_sheet_lines insert:', lErr);

  return { id: header.id, persisted: !lErr };
  } catch (e) {
    console.error('saveSheet:', e);
    return { id: null, persisted: false };
  }
}

export async function listRecentSheets(userEmail, limit = 10) {
  if (!isSupabaseConfigured()) return [];
  try {
    const sb = getSupabase();

    const { data, error } = await sb
      .from('ik_sheets')
      .select('id, year, month, total_km, total_eur, target_amount, created_at')
      .eq('user_email', userEmail)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('list sheets:', error);
      return [];
    }
    return data || [];
  } catch (e) {
    console.error('list sheets:', e);
    return [];
  }
}

/** Supprime toutes les fiches IK de l'utilisateur (lignes en cascade). */
export async function clearSheetsForUser(userEmail) {
  if (!isSupabaseConfigured()) return { deleted: 0, persisted: false };
  try {
    const sb = getSupabase();
    const { error, count } = await sb
      .from('ik_sheets')
      .delete({ count: 'exact' })
      .eq('user_email', userEmail);

    if (error) {
      console.error('clear sheets:', error);
      return { deleted: 0, persisted: false, error: error.message };
    }
    return { deleted: count ?? 0, persisted: true };
  } catch (e) {
    console.error('clearSheetsForUser:', e);
    return { deleted: 0, persisted: false };
  }
}

export async function getSheetById(id, userEmail) {
  if (!isSupabaseConfigured()) return null;
  try {
    const sb = getSupabase();

  const { data: header, error } = await sb
    .from('ik_sheets')
    .select('*')
    .eq('id', id)
    .eq('user_email', userEmail)
    .maybeSingle();

  if (error || !header) return null;

  const { data: lines } = await sb
    .from('ik_sheet_lines')
    .select('*')
    .eq('sheet_id', id)
    .order('sort_order');

  const profile = { rate: 0.446 };
  const sheetLines = (lines || []).map((l) => {
    const iso = String(l.line_date).split('T')[0];
    const [y, m, d] = iso.split('-');
    return {
      date: `${d}/${m}/${y}`,
      label: l.label,
      kms: l.kms,
      rate: Number(l.rate),
      amount: Number(l.amount),
    };
  });

  return {
    header,
    sheet: {
      lines: sheetLines,
      totalKm: header.total_km,
      totalEur: Number(header.total_eur),
      profile,
    },
  };
  } catch {
    return null;
  }
}
