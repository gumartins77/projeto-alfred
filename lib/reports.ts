import { supabase } from './supabase';
import { initials, newKey } from './utils';
import type {
  MaintenanceLineItem,
  MaintenanceReport,
  MaintenanceReportPart,
  PartListNumber,
  ReportParts,
  ReportSummary,
  ReportWithParts,
} from './types';

const REPORTS = 'maintenance_reports';
const PARTS = 'maintenance_report_parts';
const SUMMARY_COLUMNS = 'id, report_number, report_type, client_name, client_city, date, created_at';
const UNIQUE_VIOLATION = '23505';

/** Limites de tamanho por campo (espelham/limitam o que o banco aceita). */
const LIMITS = {
  short: 255,
  state: 2,
  phone: 50,
  code: 50,
  long: 10000,
  partDescription: 2000,
} as const;

/** Somente estes campos podem ser gravados pelo cliente (evita mass-assignment de id/user_id/created_at). */
const WRITABLE_FIELDS = [
  'report_type', 'machine_number', 'date', 'start_time', 'end_time',
  'client_name', 'client_address', 'client_city', 'client_phone', 'client_contact', 'client_state',
  'location', 'responsible', 'observations', 'produto', 'ordem_producao', 'ordem_venda', 'lote',
] as const;

const LINE_ITEM_FIELDS = [
  'tipo_maquina', 'numero_maquina', 'numero_patrimonio',
  'produto_quantidade_aplicada', 'material_acabamento', 'material_onde_aplicado',
] as const;

function clean(value: unknown, max: number = LIMITS.short): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function fieldLimit(field: (typeof WRITABLE_FIELDS)[number]): number {
  if (field === 'observations') return LIMITS.long;
  if (field === 'client_state') return LIMITS.state;
  if (field === 'client_phone') return LIMITS.phone;
  return LIMITS.short;
}

export function emptyLineItem(): MaintenanceLineItem {
  return { _key: newKey(), tipo_maquina: '', numero_maquina: '', numero_patrimonio: '', produto_quantidade_aplicada: '', material_acabamento: '', material_onde_aplicado: '' };
}

export function emptyPart(list: PartListNumber): MaintenanceReportPart {
  return { _key: newKey(), list_number: list, machine_number: '', fig: '', item: '', quantity: null, description: '' };
}

export function isLineItemFilled(item: MaintenanceLineItem): boolean {
  return LINE_ITEM_FIELDS.some((f) => clean(item[f]));
}

export function isPartFilled(part: MaintenanceReportPart): boolean {
  return Boolean(clean(part.machine_number) || clean(part.fig) || clean(part.item) || clean(part.description) || part.quantity);
}

function parseLineItems(raw: unknown): MaintenanceLineItem[] {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object')
    .map((v) => {
      const item: MaintenanceLineItem = { _key: newKey() };
      for (const f of LINE_ITEM_FIELDS) item[f] = typeof v[f] === 'string' ? (v[f] as string) : '';
      return item;
    });
}

function normalizeReport(row: Record<string, unknown>): MaintenanceReport {
  return { ...(row as unknown as MaintenanceReport), line_items: parseLineItems(row.line_items) };
}

function splitParts(rows: MaintenanceReportPart[]): ReportParts {
  const withKeys = rows.map((p) => ({ ...p, _key: p.id ?? newKey() }));
  return {
    parts1: withKeys.filter((p) => p.list_number === 1),
    parts2: withKeys.filter((p) => p.list_number !== 1),
  };
}

/** Monta o payload de gravação: apenas campos permitidos, aparados e limitados. */
function toPayload(report: MaintenanceReport) {
  const payload: Record<string, unknown> = {};
  for (const field of WRITABLE_FIELDS) payload[field] = clean(report[field], fieldLimit(field));
  payload.report_type = report.report_type === 'chamado' ? 'chamado' : 'rotina';
  payload.client_state = clean(report.client_state, LIMITS.state).toUpperCase();
  // Campos de horário vazios precisam ser null (coluna TIME).
  payload.start_time = clean(report.start_time) || null;
  payload.end_time = clean(report.end_time) || null;
  // Colunas NOT NULL legadas.
  payload.machine_number = clean(report.machine_number) || clean(report.line_items.find((i) => i.numero_maquina)?.numero_maquina) || '';
  payload.location = clean(report.location) || clean(report.client_city) || '';
  payload.line_items = report.line_items.filter(isLineItemFilled).slice(0, 200).map((item) => {
    const out: Record<string, string> = {};
    for (const f of LINE_ITEM_FIELDS) out[f] = clean(item[f]);
    return out;
  });
  return payload;
}

function toPartRows(reportId: string, parts: ReportParts) {
  return [...parts.parts1, ...parts.parts2].filter(isPartFilled).map((p) => {
    const qty = typeof p.quantity === 'number' && Number.isFinite(p.quantity) && p.quantity >= 0 ? p.quantity : null;
    return {
      report_id: reportId,
      list_number: p.list_number === 1 ? 1 : 2,
      machine_number: clean(p.machine_number),
      fig: clean(p.fig, LIMITS.code),
      item: clean(p.item, LIMITS.code),
      quantity: qty,
      description: clean(p.description, LIMITS.partDescription),
    };
  });
}

// ─── Consultas ──────────────────────────────────────────────────────────────

export async function listReports(): Promise<ReportSummary[]> {
  const { data, error } = await supabase
    .from(REPORTS)
    .select(SUMMARY_COLUMNS)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReportSummary[];
}

export async function getReportWithParts(id: string): Promise<ReportWithParts | null> {
  const [reportRes, partsRes] = await Promise.all([
    supabase.from(REPORTS).select('*').eq('id', id).maybeSingle(),
    supabase.from(PARTS).select('*').eq('report_id', id).order('created_at', { ascending: true }),
  ]);
  if (reportRes.error) throw reportRes.error;
  if (partsRes.error) throw partsRes.error;
  if (!reportRes.data) return null;
  return { report: normalizeReport(reportRes.data), parts: splitParts(partsRes.data ?? []) };
}

/** Busca vários relatórios completos (com peças) em apenas 2 consultas — usado no PDF mensal. */
export async function getReportsWithParts(ids: string[]): Promise<ReportWithParts[]> {
  if (ids.length === 0) return [];
  const [reportsRes, partsRes] = await Promise.all([
    supabase.from(REPORTS).select('*').in('id', ids).order('date', { ascending: true }).order('created_at', { ascending: true }),
    supabase.from(PARTS).select('*').in('report_id', ids).order('created_at', { ascending: true }),
  ]);
  if (reportsRes.error) throw reportsRes.error;
  if (partsRes.error) throw partsRes.error;

  const byReport = new Map<string, MaintenanceReportPart[]>();
  for (const part of (partsRes.data ?? []) as MaintenanceReportPart[]) {
    const list = byReport.get(part.report_id!) ?? [];
    list.push(part);
    byReport.set(part.report_id!, list);
  }
  return (reportsRes.data ?? []).map((row) => ({
    report: normalizeReport(row),
    parts: splitParts(byReport.get(row.id as string) ?? []),
  }));
}

// ─── Numeração ──────────────────────────────────────────────────────────────

/**
 * Próximo número do relatório: iniciais + sequência de 4 dígitos.
 * Usa o MAIOR número já existente (não a contagem), então exclusões não geram duplicatas.
 */
export async function nextReportNumber(userId: string, userName: string): Promise<string> {
  const { data, error } = await supabase.from(REPORTS).select('report_number').eq('user_id', userId);
  if (error) throw error;
  const max = (data ?? []).reduce((acc, row) => {
    const match = /(\d+)$/.exec(row.report_number ?? '');
    return match ? Math.max(acc, parseInt(match[1], 10)) : acc;
  }, 0);
  return `${initials(userName)}${String(max + 1).padStart(4, '0')}`;
}

// ─── Escrita ────────────────────────────────────────────────────────────────

export async function createReport(
  userId: string,
  userName: string,
  report: MaintenanceReport,
  parts: ReportParts,
): Promise<string> {
  const payload = { ...toPayload(report), user_id: userId, responsible: userName };

  // Tenta algumas vezes caso outro dispositivo tenha usado o mesmo número ao mesmo tempo.
  let created: { id: string } | null = null;
  for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
    const report_number = await nextReportNumber(userId, userName);
    const { data, error } = await supabase.from(REPORTS).insert({ ...payload, report_number }).select('id').single();
    if (!error) created = data;
    else if (error.code !== UNIQUE_VIOLATION) throw error;
  }
  if (!created) throw new Error('Não foi possível gerar um número de relatório único. Tente novamente.');

  const rows = toPartRows(created.id, parts);
  if (rows.length > 0) {
    const { error } = await supabase.from(PARTS).insert(rows);
    if (error) {
      // Desfaz o relatório para não deixar um registro incompleto.
      await supabase.from(REPORTS).delete().eq('id', created.id);
      throw error;
    }
  }
  return created.id;
}

export async function updateReport(id: string, report: MaintenanceReport, parts: ReportParts): Promise<void> {
  const { error } = await supabase.from(REPORTS).update(toPayload(report)).eq('id', id);
  if (error) throw error;

  // Estratégia segura: insere as novas peças primeiro e só então remove as antigas.
  // Se a inserção falhar, as peças anteriores permanecem intactas (antes elas eram perdidas).
  const { data: existing, error: listError } = await supabase.from(PARTS).select('id').eq('report_id', id);
  if (listError) throw listError;

  const rows = toPartRows(id, parts);
  if (rows.length > 0) {
    const { error: insertError } = await supabase.from(PARTS).insert(rows);
    if (insertError) throw insertError;
  }

  const oldIds = (existing ?? []).map((p) => p.id as string);
  if (oldIds.length > 0) {
    const { error: deleteError } = await supabase.from(PARTS).delete().in('id', oldIds);
    if (deleteError) throw deleteError;
  }
}

export async function deleteReport(id: string): Promise<void> {
  // As peças são removidas em cascata (ON DELETE CASCADE).
  const { error } = await supabase.from(REPORTS).delete().eq('id', id);
  if (error) throw error;
}
