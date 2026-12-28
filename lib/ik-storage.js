import { getSupabase, isSupabaseConfigured } from './supabase';
import { monthTotal } from './ik-amount';

function parseFrDate(dateStr) {
  const [d, m, y] = dateStr.split('/').map(Number);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function isMissingColumn(error) {
  return error?.code === '42703';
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

function canSeeAllSheets(role) {
  return role === 'super_admin';
}

export async function listRecentSheets(userEmail, limit = 50, role = null) {
  if (!isSupabaseConfigured()) return [];
  try {
    const sb = getSupabase();

    const recent = () => {
      let query = sb
        .from('ik_sheets')
        .select('id, user_email, year, month, total_km, total_eur, target_amount, created_at')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (!canSeeAllSheets(role)) query = query.eq('user_email', userEmail);
      return query;
    };

    let { data, error } = await recent().is('deleted_at', null);
    // Migration 003 pas encore exécutée : aucune fiche ne peut être marquée supprimée.
    if (isMissingColumn(error)) ({ data, error } = await recent());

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

const MIGRATION_HINT =
  'Suppression indisponible : exécuter supabase/migrations/003_ik_soft_delete.sql dans Supabase.';

/**
 * Soft delete des fiches de l'utilisateur : copie dans deleted_records puis deleted_at.
 * @param {string[]|null} ids fiches à supprimer, ou null pour tout l'historique
 */
export async function softDeleteSheets(userEmail, ids = null, role = null) {
  if (!isSupabaseConfigured()) return { deleted: 0, persisted: false };
  try {
    const sb = getSupabase();
    let query = sb
      .from('ik_sheets')
      .select('*, lines:ik_sheet_lines(*)')
      .is('deleted_at', null);
    if (!canSeeAllSheets(role)) query = query.eq('user_email', userEmail);
    if (ids) query = query.in('id', ids);

    const { data: sheets, error } = await query;
    if (error) {
      console.error('soft delete sheets:', error);
      return {
        deleted: 0,
        persisted: false,
        error: isMissingColumn(error) ? MIGRATION_HINT : error.message,
      };
    }
    if (!sheets.length) return { deleted: 0, persisted: true };

    const { error: archiveError } = await sb.from('deleted_records').insert(
      sheets.map((sheet) => ({
        source_table: 'ik_sheets',
        source_id: sheet.id,
        payload: sheet,
        deleted_by: userEmail,
      })),
    );
    if (archiveError) throw archiveError;

    let updateQuery = sb
      .from('ik_sheets')
      .update({ deleted_at: new Date().toISOString() })
      .in('id', sheets.map((sheet) => sheet.id));
    if (!canSeeAllSheets(role)) updateQuery = updateQuery.eq('user_email', userEmail);
    const { error: updateError } = await updateQuery;
    if (updateError) throw updateError;

    return { deleted: sheets.length, persisted: true };
  } catch (e) {
    console.error('softDeleteSheets:', e);
    return { deleted: 0, persisted: false };
  }
}

export async function getSheetById(id, userEmail, role = null) {
  if (!isSupabaseConfigured()) return null;
  try {
    const sb = getSupabase();

  let headerQuery = sb.from('ik_sheets').select('*').eq('id', id);
  if (!canSeeAllSheets(role)) headerQuery = headerQuery.eq('user_email', userEmail);
  const { data: header, error } = await headerQuery.maybeSingle();

  if (error || !header || header.deleted_at) return null;

  const linesQuery = () =>
    sb.from('ik_sheet_lines').select('*').eq('sheet_id', id).order('sort_order');

  let { data: lines, error: linesError } = await linesQuery().is('deleted_at', null);
  if (isMissingColumn(linesError)) ({ data: lines } = await linesQuery());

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

  const totalKm = sheetLines.reduce((sum, line) => sum + line.kms, 0);
  const rate = sheetLines[0]?.rate ?? 0.446;
  const totalEur = monthTotal(totalKm, rate);

  return {
    header,
    sheet: {
      lines: sheetLines,
      totalKm,
      totalEur,
      profile,
    },
  };
  } catch {
    return null;
  }
}
