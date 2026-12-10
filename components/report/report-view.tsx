import type { ReactNode } from 'react';
import { Building2, ClipboardList, Package, PackageCheck, Wrench, Phone, MapPin, Clock } from 'lucide-react';
import type { MaintenanceReportPart, ReportWithParts } from '@/lib/types';
import { formatDate, formatNumber, formatTime } from '@/lib/utils';
import { Section } from '@/components/ui/card';

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const empty = children === null || children === undefined || children === '';
  return (
    <div className={className}>
      <dt className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">{label}</dt>
      <dd className={empty ? 'mt-1 text-ink-muted/60' : 'mt-1 font-semibold text-ink break-words'}>{empty ? '—' : children}</dd>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-surface px-4 py-6 text-center text-sm text-ink-muted">{children}</p>;
}

function PartsList({ parts, empty }: { parts: MaintenanceReportPart[]; empty: string }) {
  if (parts.length === 0) return <Empty>{empty}</Empty>;
  return (
    <>
      {/* Tabela no desktop */}
      <div className="hidden overflow-hidden rounded-xl border border-line sm:block">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-2.5">Nº máquina</th>
              <th scope="col" className="px-4 py-2.5">Fig.</th>
              <th scope="col" className="px-4 py-2.5">Item</th>
              <th scope="col" className="px-4 py-2.5 text-center">Qtd.</th>
              <th scope="col" className="px-4 py-2.5">Descrição</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {parts.map((p) => (
              <tr key={p._key ?? p.id} className="hover:bg-surface/60">
                <td className="px-4 py-3 font-semibold">{p.machine_number || '—'}</td>
                <td className="px-4 py-3">{p.fig || '—'}</td>
                <td className="px-4 py-3">{p.item || '—'}</td>
                <td className="px-4 py-3 text-center tabular-nums">{formatNumber(p.quantity) || '—'}</td>
                <td className="px-4 py-3">{p.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Cards no celular */}
      <ul className="space-y-2 sm:hidden">
        {parts.map((p) => (
          <li key={p._key ?? p.id} className="rounded-xl border border-line p-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-ink">{p.description || 'Sem descrição'}</p>
              {p.quantity != null && <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-xs font-bold tabular-nums">× {formatNumber(p.quantity)}</span>}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Máq. {p.machine_number || '—'} · Fig. {p.fig || '—'} · Item {p.item || '—'}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ReportView({ data }: { data: ReportWithParts }) {
  const { report, parts } = data;
  const duration = (() => {
    if (!report.start_time || !report.end_time) return null;
    const [h1, m1] = report.start_time.split(':').map(Number);
    const [h2, m2] = report.end_time.split(':').map(Number);
    const mins = h2 * 60 + m2 - (h1 * 60 + m1);
    if (!(mins > 0)) return null;
    return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`;
  })();

  return (
    <div className="space-y-4 sm:space-y-5">
      <Section step={1} icon={<Building2 className="size-4" />} title="Dados do cliente">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Cliente">{report.client_name}</Field>
          <Field label="Contato">{report.client_contact}</Field>
          <Field label="Telefone">
            {report.client_phone && (
              <a href={`tel:${report.client_phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 text-brand hover:underline">
                <Phone className="size-3.5" aria-hidden /> {report.client_phone}
              </a>
            )}
          </Field>
          <Field label="Endereço" className="sm:col-span-2">
            {report.client_address && (
              <span className="inline-flex items-start gap-1.5">
                <MapPin className="mt-1 size-3.5 shrink-0 text-ink-muted" aria-hidden /> {report.client_address}
              </span>
            )}
          </Field>
          <Field label="Cidade / UF">{[report.client_city, report.client_state].filter(Boolean).join(' / ')}</Field>
        </dl>
      </Section>

      <Section step={2} icon={<ClipboardList className="size-4" />} title="Dados do serviço">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
          <Field label="Data">{formatDate(report.date)}</Field>
          <Field label="Horário">
            {(report.start_time || report.end_time) && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-ink-muted" aria-hidden />
                {formatTime(report.start_time) || '—'} – {formatTime(report.end_time) || '—'}
                {duration && <span className="font-normal text-ink-muted">({duration})</span>}
              </span>
            )}
          </Field>
          <Field label="Responsável">{report.responsible}</Field>
          <Field label="Produto">{report.produto}</Field>
          <Field label="Ordem de produção">{report.ordem_producao}</Field>
          <Field label="Ordem de venda">{report.ordem_venda}</Field>
          <Field label="Lote">{report.lote}</Field>
        </dl>
        <div className="mt-5 rounded-xl bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">Serviço realizado</p>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-ink">{report.observations?.trim() || <span className="text-ink-muted/70">Não informado.</span>}</p>
        </div>
      </Section>

      <Section step={3} icon={<Wrench className="size-4" />} title="Itens de manutenção" description={`${report.line_items.length} item(ns)`}>
        {report.line_items.length === 0 ? (
          <Empty>Nenhum item registrado.</Empty>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {report.line_items.map((item, i) => (
              <li key={item._key ?? i} className="rounded-xl border border-line p-4">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-brand">Item {i + 1}</p>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <Field label="Tipo de máquina">{item.tipo_maquina}</Field>
                  <Field label="Nº máquina">{item.numero_maquina}</Field>
                  <Field label="Nº patrimônio">{item.numero_patrimonio}</Field>
                  <Field label="Produto / qtd.">{item.produto_quantidade_aplicada}</Field>
                  <Field label="Material / acabamento">{item.material_acabamento}</Field>
                  <Field label="Onde aplicado">{item.material_onde_aplicado}</Field>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section step={4} icon={<Package className="size-4" />} title="Peças a serem substituídas" description={`${parts.parts1.length} peça(s)`}>
        <PartsList parts={parts.parts1} empty="Nenhuma peça a substituir." />
      </Section>

      <Section step={5} icon={<PackageCheck className="size-4" />} title="Peças substituídas" description={`${parts.parts2.length} peça(s)`}>
        <PartsList parts={parts.parts2} empty="Nenhuma peça substituída." />
      </Section>
    </div>
  );
}
