'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Download, Pencil, Trash2, Printer } from 'lucide-react';
import { deleteReport, getReportWithParts, updateReport } from '@/lib/reports';
import { useAuth } from '@/lib/auth';
import { cacheKeys, readCache, removeCache, writeCache } from '@/lib/cache';
import type { MaintenanceReport, ReportParts, ReportSummary, ReportWithParts } from '@/lib/types';
import { errorMessage, formatDate } from '@/lib/utils';
import { ReportForm } from '@/components/report/report-form';
import { ReportView } from '@/components/report/report-view';
import { Button, buttonClasses } from '@/components/ui/button';
import { Badge, Eyebrow, Spinner } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function RelatorioPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const cacheKey = cacheKeys.report(userId, id);
  const [data, setData] = useState<ReportWithParts | null>(() => (userId ? readCache<ReportWithParts>(cacheKey) : null));
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>(() => (data ? 'ready' : 'loading'));
  const [editing, setEditing] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const validId = UUID_RE.test(id);

  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!validId) return;
    let active = true;
    getReportWithParts(id)
      .then((result) => {
        if (!active) return;
        setData(result);
        setStatus(result ? 'ready' : 'not-found');
        if (!userId) return;
        if (result) writeCache(cacheKey, result);
        else removeCache(cacheKey);
      })
      .catch((err) => {
        console.error(err);
        // Já exibindo a versão em cache (ex.: sem sinal): mantém na tela.
        if (active) setStatus((s) => (s === 'ready' ? s : 'error'));
      });
    return () => {
      active = false;
    };
  }, [id, validId, reloadToken, userId, cacheKey]);

  const handleSave = async (report: MaintenanceReport, parts: ReportParts) => {
    try {
      await updateReport(id, report, parts);
      const fresh = await getReportWithParts(id);
      setData(fresh);
      if (fresh && userId) writeCache(cacheKey, fresh);
      setEditing(false);
      toast.success('Alterações salvas.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(`Não foi possível salvar: ${errorMessage(err)}`);
      throw err;
    }
  };

  const handlePdf = async () => {
    if (!data) return;
    setGeneratingPdf(true);
    try {
      const { downloadReportPdf } = await import('@/lib/pdf');
      await downloadReportPdf(data);
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar o PDF. Tente novamente.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteReport(id);
      if (userId) {
        removeCache(cacheKey);
        const list = readCache<ReportSummary[]>(cacheKeys.list(userId));
        if (list) writeCache(cacheKeys.list(userId), list.filter((r) => r.id !== id));
      }
      toast.success('Relatório excluído.');
      router.replace('/dashboard');
    } catch (err) {
      toast.error(`Não foi possível excluir: ${errorMessage(err)}`);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (validId && status === 'loading') return <Spinner label="Carregando relatório…" />;

  if (!validId || status !== 'ready' || !data) {
    return (
      <div className="flex flex-col items-center py-20 text-center">
        <p className="text-sm font-bold uppercase tracking-[0.1em] text-brand">{status === 'error' ? 'Erro' : 'Não encontrado'}</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">
          {status === 'error' ? 'Não foi possível carregar o relatório' : 'Relatório não encontrado'}
        </h1>
        <p className="mt-2 max-w-sm text-ink-muted">
          {status === 'error' ? 'Verifique sua conexão e tente novamente.' : 'Ele pode ter sido excluído ou você não tem acesso a ele.'}
        </p>
        <div className="mt-8 flex gap-2">
          {status === 'error' && <Button onClick={() => { setStatus('loading'); setReloadToken((n) => n + 1); }}>Tentar novamente</Button>}
          <Link href="/dashboard" className={buttonClasses('secondary')}>Voltar aos relatórios</Link>
        </div>
      </div>
    );
  }

  const { report } = data;
  const title = report.report_number ? `Relatório ${report.report_number}` : 'Relatório';

  return (
    <>
      <title>{`${title} · Relatórios Mundial`}</title>
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-start gap-3">
          <Link href="/dashboard" aria-label="Voltar" className="no-print mt-1 rounded-xl p-2 text-ink-muted hover:bg-white hover:text-ink">
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0">
            <Eyebrow>{editing ? 'Editando relatório' : 'Boletim de manutenção'}</Eyebrow>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{report.client_name || title}</h1>
              <Badge tone={report.report_type === 'chamado' ? 'brand' : 'neutral'}>{report.report_type === 'chamado' ? 'Chamado' : 'Rotina'}</Badge>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              Nº <strong className="font-semibold text-ink-soft">{report.report_number || '—'}</strong> · {formatDate(report.date)}
              {report.client_city && <> · {report.client_city}{report.client_state && `/${report.client_state}`}</>}
            </p>
          </div>
        </div>

        {!editing && (
          <div className="no-print grid grid-cols-2 gap-2 sm:flex">
            <Button onClick={handlePdf} loading={generatingPdf} className="col-span-2 sm:order-last">
              {!generatingPdf && <Download className="size-4" aria-hidden />} {generatingPdf ? 'Gerando PDF…' : 'Baixar PDF'}
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="size-4" aria-hidden /> Editar
            </Button>
            <Button variant="secondary" onClick={() => window.print()} className="max-sm:hidden">
              <Printer className="size-4" aria-hidden /> Imprimir
            </Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden /> Excluir
            </Button>
          </div>
        )}
      </div>

      {editing ? (
        <ReportForm
          initial={{ report: data.report, parts: data.parts }}
          submitLabel="Salvar alterações"
          onSubmit={handleSave}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <ReportView data={data} />
      )}

      <ConfirmDialog
        open={confirmDelete}
        destructive
        title="Excluir este relatório?"
        description={<>O relatório <strong>{report.report_number || ''}</strong> e todas as suas peças serão removidos permanentemente. Esta ação não pode ser desfeita.</>}
        confirmLabel="Excluir"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
