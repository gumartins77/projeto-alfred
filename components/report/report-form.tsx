'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, ClipboardList, Package, PackageCheck, Wrench, Save, RotateCcw } from 'lucide-react';
import type { MaintenanceLineItem, MaintenanceReport, MaintenanceReportPart, ReportParts, ReportType } from '@/lib/types';
import { isLineItemFilled, isPartFilled } from '@/lib/reports';
import { Button } from '@/components/ui/button';
import { InputField, TextAreaField } from '@/components/ui/field';
import { Section } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { LineItemsEditor, PartsEditor } from './editors';

interface FormState {
  report: MaintenanceReport;
  parts: ReportParts;
}

interface ReportFormProps {
  initial: FormState;
  submitLabel: string;
  /** Se informado, o formulário salva rascunho local automaticamente (útil em campo). */
  draftKey?: string;
  onSubmit: (report: MaintenanceReport, parts: ReportParts) => Promise<void>;
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const UF = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];

function maskPhone(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function readDraft(key?: string): FormState | null {
  if (!key || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as FormState) : null;
  } catch {
    return null;
  }
}

export function ReportForm({ initial, submitLabel, draftKey, onSubmit, onCancel, onDirtyChange }: ReportFormProps) {
  const [draftRestored, setDraftRestored] = useState(() => Boolean(readDraft(draftKey)));
  const [state, setState] = useState<FormState>(() => {
    const draft = readDraft(draftKey);
    if (draft) {
      // Mantém o número sugerido atual, mas restaura o restante do que foi digitado.
      return { report: { ...draft.report, report_number: initial.report.report_number }, parts: draft.parts };
    }
    return initial;
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const dirty = useMemo(() => JSON.stringify(state) !== baseline, [state, baseline]);

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  // Avisa antes de fechar/recarregar a aba com alterações pendentes.
  useEffect(() => {
    if (!dirty || submitting) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, submitting]);

  // Rascunho automático (debounce de 600 ms).
  useEffect(() => {
    if (!draftKey || !dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(state));
      } catch {
        /* armazenamento cheio/indisponível: ignora */
      }
    }, 600);
    return () => clearTimeout(t);
  }, [state, draftKey, dirty]);

  const { report, parts } = state;

  const set = useCallback(<K extends keyof MaintenanceReport>(field: K, value: MaintenanceReport[K]) => {
    setState((s) => ({ ...s, report: { ...s.report, [field]: value } }));
    setErrors((e) => (e[field as string] ? { ...e, [field as string]: '' } : e));
  }, []);

  const setLineItems = useCallback((items: MaintenanceLineItem[]) => set('line_items', items), [set]);
  const setParts1 = useCallback((p: MaintenanceReportPart[]) => setState((s) => ({ ...s, parts: { ...s.parts, parts1: p } })), []);
  const setParts2 = useCallback((p: MaintenanceReportPart[]) => setState((s) => ({ ...s, parts: { ...s.parts, parts2: p } })), []);

  const discardDraft = () => {
    if (draftKey) localStorage.removeItem(draftKey);
    setState(initial);
    setDraftRestored(false);
  };

  const handleCancel = () => (dirty ? setConfirmCancel(true) : onCancel());
  const discardAndLeave = () => {
    if (draftKey) localStorage.removeItem(draftKey);
    setConfirmCancel(false);
    onCancel();
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!report.date) next.date = 'Informe a data do serviço.';
    if (!report.client_name?.trim()) next.client_name = 'Informe o cliente.';
    if (report.start_time && report.end_time && report.end_time < report.start_time) next.end_time = 'O término deve ser depois do início.';
    if (report.client_state && !UF.includes(report.client_state.toUpperCase())) next.client_state = 'UF inválida.';
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) document.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    return !first;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSubmit(report, parts);
      if (draftKey) localStorage.removeItem(draftKey);
      setBaseline(JSON.stringify(state));
    } finally {
      setSubmitting(false);
    }
  };

  const counts = {
    items: report.line_items.filter(isLineItemFilled).length,
    parts1: parts.parts1.filter(isPartFilled).length,
    parts2: parts.parts2.filter(isPartFilled).length,
  };

  const nav = [
    { id: 'cliente', label: 'Cliente', icon: Building2 },
    { id: 'servico', label: 'Serviço', icon: ClipboardList },
    { id: 'itens', label: 'Itens', icon: Wrench, count: counts.items },
    { id: 'pecas-a-substituir', label: 'A substituir', icon: Package, count: counts.parts1 },
    { id: 'pecas-substituidas', label: 'Substituídas', icon: PackageCheck, count: counts.parts2 },
  ];

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
      {draftRestored && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>Restauramos o rascunho que você não terminou.</span>
          <Button variant="ghost" size="sm" onClick={discardDraft} className="text-amber-900 hover:bg-amber-100">
            <RotateCcw className="size-4" aria-hidden /> Começar do zero
          </Button>
        </div>
      )}

      {/* Navegação rápida entre seções */}
      <nav aria-label="Seções do relatório" className="scrollbar-none sticky top-16 z-30 -mx-4 overflow-x-auto bg-canvas/90 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6">
        <ul className="flex gap-2">
          {nav.map(({ id, label, icon: Icon, count }) => (
            <li key={id}>
              <a href={`#${id}`} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink-soft transition-colors hover:border-brand/40 hover:text-brand">
                <Icon className="size-4" aria-hidden />
                {label}
                {count !== undefined && count > 0 && (
                  <span className="ml-0.5 rounded-full bg-brand px-1.5 text-[11px] leading-[18px] text-white">{count}</span>
                )}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="cliente" step={1} title="Dados do cliente" description="Quem recebeu o atendimento.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField name="client_name" label="Cliente" required value={report.client_name ?? ''} onChange={(e) => set('client_name', e.target.value)} error={errors.client_name} placeholder="Razão social ou nome" autoComplete="organization" maxLength={255} />
          <InputField label="Contato" value={report.client_contact ?? ''} onChange={(e) => set('client_contact', e.target.value)} placeholder="Pessoa de contato" autoComplete="off" maxLength={255} />
          <InputField label="Telefone" type="tel" inputMode="tel" value={report.client_phone ?? ''} onChange={(e) => set('client_phone', maskPhone(e.target.value))} placeholder="(11) 99999-9999" autoComplete="tel" />
          <InputField label="Endereço" value={report.client_address ?? ''} onChange={(e) => set('client_address', e.target.value)} placeholder="Rua, número, complemento" autoComplete="street-address" maxLength={255} />
          <div className="grid grid-cols-[1fr_6rem] gap-4">
            <InputField label="Cidade" value={report.client_city ?? ''} onChange={(e) => set('client_city', e.target.value)} placeholder="Cidade" autoComplete="address-level2" maxLength={100} />
            <InputField name="client_state" label="UF" value={report.client_state ?? ''} onChange={(e) => set('client_state', e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))} error={errors.client_state} placeholder="SP" list="uf-list" autoComplete="address-level1" />
            <datalist id="uf-list">{UF.map((u) => <option key={u} value={u} />)}</datalist>
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-ink-soft">Tipo de atendimento</span>
            <div role="radiogroup" aria-label="Tipo de atendimento" className="grid h-11 grid-cols-2 rounded-xl border border-line bg-surface p-1">
              {(['rotina', 'chamado'] as ReportType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={report.report_type === t}
                  onClick={() => set('report_type', t)}
                  className={cn(
                    'rounded-lg text-sm font-semibold capitalize transition-colors',
                    report.report_type === t ? 'bg-white text-brand shadow-sm ring-1 ring-line' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section id="servico" step={2} title="Dados do serviço" description="Quando e o que foi feito.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <InputField name="date" wrapperClassName="col-span-2 sm:col-span-1" label="Data" type="date" required value={report.date} onChange={(e) => set('date', e.target.value)} error={errors.date} />
          <InputField label="Início" type="time" value={report.start_time?.slice(0, 5) ?? ''} onChange={(e) => set('start_time', e.target.value)} />
          <InputField name="end_time" label="Término" type="time" value={report.end_time?.slice(0, 5) ?? ''} onChange={(e) => set('end_time', e.target.value)} error={errors.end_time} />
        </div>
        <TextAreaField
          wrapperClassName="mt-4"
          label="Serviço realizado"
          value={report.observations ?? ''}
          onChange={(e) => set('observations', e.target.value)}
          placeholder="Descreva o serviço realizado, diagnósticos e recomendações…"
          maxLength={10000}
          rows={4}
          hint={`${(report.observations ?? '').length.toLocaleString('pt-BR')} / 10.000`}
        />
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InputField label="Produto" value={report.produto ?? ''} onChange={(e) => set('produto', e.target.value)} maxLength={255} />
          <InputField label="Ordem de produção" value={report.ordem_producao ?? ''} onChange={(e) => set('ordem_producao', e.target.value)} maxLength={255} />
          <InputField label="Ordem de venda" value={report.ordem_venda ?? ''} onChange={(e) => set('ordem_venda', e.target.value)} maxLength={255} />
          <InputField label="Lote" value={report.lote ?? ''} onChange={(e) => set('lote', e.target.value)} maxLength={255} />
        </div>
      </Section>

      <Section id="itens" step={3} title="Itens de manutenção" description="Máquinas atendidas e materiais aplicados.">
        <LineItemsEditor items={report.line_items} onChange={setLineItems} />
      </Section>

      <Section id="pecas-a-substituir" step={4} title="Peças a serem substituídas" description="Peças que precisam de troca em uma próxima visita.">
        <PartsEditor list={1} parts={parts.parts1} onChange={setParts1} />
      </Section>

      <Section id="pecas-substituidas" step={5} title="Peças substituídas" description="Peças trocadas neste atendimento.">
        <PartsEditor list={2} parts={parts.parts2} onChange={setParts2} />
      </Section>

      {/* Barra de ações fixa */}
      <div className="safe-bottom sticky bottom-0 z-30 -mx-4 border-t border-line bg-white/95 px-4 pt-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:rounded-2xl md:border md:shadow-card">
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-sm text-ink-muted sm:block" aria-live="polite">
            {dirty ? (draftKey ? 'Rascunho salvo neste dispositivo.' : 'Há alterações não salvas.') : 'Nenhuma alteração pendente.'}
          </p>
          <div className="flex flex-1 gap-2 sm:flex-none">
            <Button variant="secondary" onClick={handleCancel} disabled={submitting} className="flex-1 sm:flex-none">Cancelar</Button>
            <Button type="submit" loading={submitting} className="flex-[2] sm:flex-none">
              {!submitting && <Save className="size-4" aria-hidden />} {submitting ? 'Salvando…' : submitLabel}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        destructive
        title="Descartar alterações?"
        description="As informações preenchidas e não salvas serão perdidas."
        confirmLabel="Descartar"
        cancelLabel="Continuar editando"
        onConfirm={discardAndLeave}
        onCancel={() => setConfirmCancel(false)}
      />
    </form>
  );
}
