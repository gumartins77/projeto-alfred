export type ReportType = 'rotina' | 'chamado';
export type PartListNumber = 1 | 2; // 1 = a serem substituídas, 2 = substituídas

export interface MaintenanceLineItem {
  /** Chave local apenas para o React; nunca é persistida. */
  _key?: string;
  tipo_maquina?: string;
  numero_maquina?: string;
  numero_patrimonio?: string;
  produto_quantidade_aplicada?: string;
  material_acabamento?: string;
  material_onde_aplicado?: string;
}

export interface MaintenanceReportPart {
  _key?: string;
  id?: string;
  report_id?: string;
  list_number: PartListNumber;
  machine_number?: string;
  fig?: string;
  item?: string;
  quantity?: number | null;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ReportParts {
  parts1: MaintenanceReportPart[];
  parts2: MaintenanceReportPart[];
}

export interface MaintenanceReport {
  id?: string;
  user_id?: string;
  report_number?: string;
  report_type: ReportType;
  machine_number: string;
  date: string;
  start_time?: string | null;
  end_time?: string | null;
  client_name?: string;
  client_address?: string;
  client_city?: string;
  client_phone?: string;
  client_contact?: string;
  client_state?: string;
  location: string;
  responsible: string;
  observations?: string;
  produto?: string;
  ordem_producao?: string;
  ordem_venda?: string;
  lote?: string;
  line_items: MaintenanceLineItem[];
  created_at?: string;
  updated_at?: string;
}

/** Campos exibidos na listagem do dashboard (consulta mais leve). */
export type ReportSummary = Pick<
  MaintenanceReport,
  'id' | 'report_number' | 'report_type' | 'client_name' | 'client_city' | 'date' | 'created_at'
>;

export interface ReportWithParts {
  report: MaintenanceReport;
  parts: ReportParts;
}
