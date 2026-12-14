'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { createReport, emptyLineItem, nextReportNumber } from '@/lib/reports';
import { cacheKeys, removeCache } from '@/lib/cache';
import type { MaintenanceReport, ReportParts } from '@/lib/types';
import { errorMessage, todayIso } from '@/lib/utils';
import { ReportForm } from '@/components/report/report-form';
import { Badge, Eyebrow, Spinner } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

function blankReport(responsible: string): MaintenanceReport {
  return {
    report_type: 'rotina',
    machine_number: '',
    date: todayIso(),
    start_time: '',
    end_time: '',
    location: '',
    responsible,
    observations: '',
    client_name: '', client_address: '', client_city: '', client_phone: '', client_contact: '', client_state: '',
    produto: '', ordem_producao: '', ordem_venda: '', lote: '',
    line_items: [emptyLineItem()],
  };
}

export default function NovoRelatorio() {
  const { user, displayName } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [initial, setInitial] = useState<{ report: MaintenanceReport; parts: ReportParts } | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    nextReportNumber(user.id, displayName)
      .catch(() => '')
      .then((number) => {
        if (!active) return;
        setInitial({ report: { ...blankReport(displayName), report_number: number }, parts: { parts1: [], parts2: [] } });
      });
    return () => { active = false; };
  }, [user, displayName]);

  if (!user || !initial) return <Spinner label="Preparando formulário…" />;

  const handleSubmit = async (report: MaintenanceReport, parts: ReportParts) => {
    try {
      const id = await createReport(user.id, displayName, report, parts);
      removeCache(cacheKeys.list(user.id));
      toast.success('Relatório criado com sucesso.');
      router.replace(`/relatorio/${id}`);
    } catch (err) {
      toast.error(`Não foi possível salvar: ${errorMessage(err)}`);
      throw err;
    }
  };

  return (
    <>
      <title>Novo relatório · Relatórios Mundial</title>
      <div className="mb-6 flex items-start gap-3">
        <Link href="/dashboard" aria-label="Voltar" className="mt-1 rounded-xl p-2 text-ink-muted hover:bg-white hover:text-ink">
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <Eyebrow>Boletim de manutenção</Eyebrow>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Novo relatório</h1>
            {initial.report.report_number && <Badge tone="brand">Nº {initial.report.report_number}</Badge>}
          </div>
          <p className="mt-1 text-sm text-ink-muted">Responsável: <strong className="font-semibold text-ink-soft">{displayName}</strong> · O número é confirmado ao salvar.</p>
        </div>
      </div>
      <ReportForm
        initial={initial}
        draftKey={`draft:novo-relatorio:${user.id}`}
        submitLabel="Salvar relatório"
        onSubmit={handleSubmit}
        onCancel={() => router.push('/dashboard')}
      />
    </>
  );
}
