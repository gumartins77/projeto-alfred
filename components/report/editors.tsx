'use client';

import { memo } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type { MaintenanceLineItem, MaintenanceReportPart, PartListNumber } from '@/lib/types';
import { emptyLineItem, emptyPart } from '@/lib/reports';
import { newKey } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';

function RowHeader({ label, onDuplicate, onRemove }: { label: string; onDuplicate: () => void; onRemove: () => void }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <span className="text-xs font-bold uppercase tracking-[0.08em] text-ink-muted">{label}</span>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={onDuplicate} aria-label={`Duplicar ${label}`}>
          <Copy className="size-4" aria-hidden /> <span className="hidden sm:inline">Duplicar</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onRemove} className="text-brand hover:bg-brand-50 hover:text-brand" aria-label={`Remover ${label}`}>
          <Trash2 className="size-4" aria-hidden /> <span className="hidden sm:inline">Remover</span>
        </Button>
      </div>
    </div>
  );
}

function EmptyList({ text, onAdd, addLabel }: { text: string; onAdd: () => void; addLabel: string }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-line px-4 py-8 text-center">
      <p className="text-sm text-ink-muted">{text}</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={onAdd}>
        <Plus className="size-4" aria-hidden /> {addLabel}
      </Button>
    </div>
  );
}

// ─── Itens de manutenção ────────────────────────────────────────────────────

const LINE_FIELDS: { key: keyof MaintenanceLineItem; label: string; placeholder: string }[] = [
  { key: 'tipo_maquina', label: 'Tipo de máquina', placeholder: 'Ex.: Compressor' },
  { key: 'numero_maquina', label: 'Nº da máquina', placeholder: 'MNT-001' },
  { key: 'numero_patrimonio', label: 'Nº patrimônio', placeholder: 'PAT-001' },
  { key: 'produto_quantidade_aplicada', label: 'Produto / qtd. aplicada', placeholder: 'Óleo lubrificante — 500 ml' },
  { key: 'material_acabamento', label: 'Material / acabamento', placeholder: 'Aço galvanizado' },
  { key: 'material_onde_aplicado', label: 'Onde aplicado', placeholder: 'Rolamentos principais' },
];

export const LineItemsEditor = memo(function LineItemsEditor({
  items,
  onChange,
}: {
  items: MaintenanceLineItem[];
  onChange: (items: MaintenanceLineItem[]) => void;
}) {
  const update = (index: number, key: keyof MaintenanceLineItem, value: string) =>
    onChange(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));
  const add = () => onChange([...items, emptyLineItem()]);
  const duplicate = (index: number) => onChange([...items.slice(0, index + 1), { ...items[index], _key: newKey() }, ...items.slice(index + 1)]);
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  if (items.length === 0) return <EmptyList text="Nenhum item de manutenção adicionado." onAdd={add} addLabel="Adicionar item" />;

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <fieldset key={item._key ?? index} className="rounded-xl border border-line bg-surface/60 p-3.5 sm:p-4">
          <legend className="sr-only">Item {index + 1}</legend>
          <RowHeader label={`Item ${index + 1}`} onDuplicate={() => duplicate(index)} onRemove={() => remove(index)} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LINE_FIELDS.map((f) => (
              <InputField
                key={f.key}
                label={f.label}
                value={(item[f.key] as string) ?? ''}
                onChange={(e) => update(index, f.key, e.target.value)}
                placeholder={f.placeholder}
                maxLength={255}
              />
            ))}
          </div>
        </fieldset>
      ))}
      <Button variant="secondary" onClick={add} className="w-full border-dashed">
        <Plus className="size-4" aria-hidden /> Adicionar item
      </Button>
    </div>
  );
});

// ─── Peças ──────────────────────────────────────────────────────────────────

export const PartsEditor = memo(function PartsEditor({
  list,
  parts,
  onChange,
}: {
  list: PartListNumber;
  parts: MaintenanceReportPart[];
  onChange: (parts: MaintenanceReportPart[]) => void;
}) {
  const update = (index: number, patch: Partial<MaintenanceReportPart>) =>
    onChange(parts.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  const add = () => onChange([...parts, emptyPart(list)]);
  const duplicate = (index: number) => onChange([...parts.slice(0, index + 1), { ...parts[index], id: undefined, _key: newKey() }, ...parts.slice(index + 1)]);
  const remove = (index: number) => onChange(parts.filter((_, i) => i !== index));

  if (parts.length === 0) {
    return <EmptyList text={list === 1 ? 'Nenhuma peça a substituir.' : 'Nenhuma peça substituída.'} onAdd={add} addLabel="Adicionar peça" />;
  }

  return (
    <div className="space-y-3">
      {parts.map((part, index) => (
        <fieldset key={part._key ?? part.id ?? index} className="rounded-xl border border-line bg-surface/60 p-3.5 sm:p-4">
          <legend className="sr-only">Peça {index + 1}</legend>
          <RowHeader label={`Peça ${index + 1}`} onDuplicate={() => duplicate(index)} onRemove={() => remove(index)} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <InputField wrapperClassName="col-span-2 sm:col-span-1" label="Nº máquina" value={part.machine_number ?? ''} onChange={(e) => update(index, { machine_number: e.target.value })} placeholder="MNT-001" maxLength={255} />
            <InputField label="Fig." value={part.fig ?? ''} onChange={(e) => update(index, { fig: e.target.value })} maxLength={50} />
            <InputField label="Item" value={part.item ?? ''} onChange={(e) => update(index, { item: e.target.value })} maxLength={50} />
            <InputField
              wrapperClassName="col-span-2 sm:col-span-1"
              label="Quantidade"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={part.quantity ?? ''}
              onChange={(e) => update(index, { quantity: e.target.value === '' ? null : Number(e.target.value) })}
              placeholder="0"
            />
            <InputField wrapperClassName="col-span-2 sm:col-span-4" label="Descrição" value={part.description ?? ''} onChange={(e) => update(index, { description: e.target.value })} placeholder="Descrição da peça" maxLength={2000} />
          </div>
        </fieldset>
      ))}
      <Button variant="secondary" onClick={add} className="w-full border-dashed">
        <Plus className="size-4" aria-hidden /> Adicionar peça
      </Button>
    </div>
  );
});
