'use client';

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronDown, ChevronRight, FileDown, FileText, Plus, Search, X, AlertCircle, Siren, CalendarCheck2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { getReportWithParts, getReportsWithParts, listReports } from '@/lib/reports';
import { cacheKeys, readCache, writeCache } from '@/lib/cache';
import type { ReportSummary, ReportType } from '@/lib/types';
import { addDays, errorMessage, formatDate, monthKey, monthLabel, normalizeSearch, toIsoDate, todayIso } from '@/lib/utils';
import { Button, buttonClasses } from '@/components/ui/button';
import { Badge, Card, Eyebrow, Skeleton } from '@/components/ui/card';
import { inputClasses } from '@/components/ui/field';
import { cn } from '@/components/ui/cn';
import { useToast } from '@/components/ui/toast';

type Period = 'all' | 'today' | 'last7' | 'month' | 'last30' | 'custom';
type TypeFilter = 'all' | ReportType;

const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'today', label: 'Hoje' },
  { value: 'last7', label: '7 dias' },
  { value: 'month', label: 'Este mês' },
  { value: 'last30', label: '30 dias' },
  { value: 'custom', label: 'Período…' },
];

function rangeFor(period: Period, from: string, to: string): [string, string] | null {
  const now = new Date();
  const today = todayIso();
  switch (period) {
    case 'today': return [today, today];
    case 'last7': return [toIsoDate(addDays(now, -6)), today];
    case 'last30': return [toIsoDate(addDays(now, -29)), today];
    case 'month': return [toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))];
    case 'custom': return from || to ? [from || '0000-01-01', to || '9999-12-31'] : null;
    default: return null;
  }
}

function StatCard({ label, value, hint, icon: Icon, accent }: { label: string; value: number | string; hint?: string; icon: typeof FileText; accent?: boolean }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">{label}</p>
        <span className={cn('flex size-8 items-center justify-center rounded-lg', accent ? 'bg-brand text-white' : 'bg-brand-50 text-brand')}>
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
    </Card>
  );
}

// Relatórios já pré-carregados nesta sessão (evita repetir a consulta a cada hover).
const prefetched = new Set<string>();

export default function Dashboard() {
  const { user, displayName } = useAuth();
  const userId = user?.id ?? '';
  const toast = useToast();
  // Mostra na hora a última lista salva no aparelho; a consulta abaixo atualiza em seguida.
  const [reports, setReports] = useState<ReportSummary[] | null>(() => (userId ? readCache<ReportSummary[]>(cacheKeys.list(userId)) : null));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Period>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [pdfGroup, setPdfGroup] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    listReports()
      .then((data) => {
        if (!active) return;
        setReports(data);
        setLoadError(null);
        if (userId) writeCache(cacheKeys.list(userId), data);
      })
      .catch((err) => {
        if (!active) return;
        // Com dados em cache (ex.: sem sinal), mantém a lista e só avisa.
        if (userId && readCache(cacheKeys.list(userId))) toast.show('Sem conexão — mostrando os últimos dados salvos.');
        else setLoadError(errorMessage(err, 'Não foi possível carregar os relatórios.'));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast é estável
  }, [reloadToken, userId]);

  // Pré-carrega o relatório ao passar o mouse/tocar, para ele abrir sem espera.
  const prefetchReport = (id: string) => {
    if (!userId || prefetched.has(id)) return;
    prefetched.add(id);
    getReportWithParts(id)
      .then((d) => d && writeCache(cacheKeys.report(userId, id), d))
      .catch(() => prefetched.delete(id));
  };

  const retry = () => {
    setLoadError(null);
    setReports(null);
    setReloadToken((n) => n + 1);
  };

  const stats = useMemo(() => {
    const list = reports ?? [];
    const thisMonth = monthKey(todayIso());
    const weekStart = toIsoDate(addDays(new Date(), -6));
    const month = list.filter((r) => monthKey(r.date) === thisMonth);
    return {
      total: list.length,
      month: month.length,
      monthCalls: month.filter((r) => r.report_type === 'chamado').length,
      week: list.filter((r) => r.date >= weekStart).length,
    };
  }, [reports]);

  const filtered = useMemo(() => {
    const term = normalizeSearch(deferredSearch.trim());
    const range = rangeFor(period, from, to);
    return (reports ?? []).filter((r) => {
      if (typeFilter !== 'all' && r.report_type !== typeFilter) return false;
      if (range && (r.date < range[0] || r.date > range[1])) return false;
      if (term) {
        const haystack = normalizeSearch(`${r.report_number} ${r.client_name} ${r.client_city}`);
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  }, [reports, deferredSearch, period, from, to, typeFilter]);

  const groups = useMemo(() => {
    const map = new Map<string, ReportSummary[]>();
    for (const r of filtered) {
      const key = monthKey(r.date) ?? 'sem-data';
      map.set(key, [...(map.get(key) ?? []), r]);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, items]) => ({ key, label: key === 'sem-data' ? 'Sem data' : monthLabel(key), items }));
  }, [filtered]);

  const hasFilters = search !== '' || period !== 'all' || typeFilter !== 'all';
  const clearFilters = () => {
    setSearch('');
    setPeriod('all');
    setTypeFilter('all');
    setFrom('');
    setTo('');
  };

  const toggleGroup = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const handleMonthlyPdf = async (key: string, label: string, items: ReportSummary[]) => {
    setPdfGroup(key);
    try {
      const [{ downloadMonthlyPdf }, full] = await Promise.all([
        import('@/lib/pdf'),
        getReportsWithParts(items.map((r) => r.id!).filter(Boolean)),
      ]);
      await downloadMonthlyPdf(full, label);
      toast.success(`PDF de ${label} gerado com ${full.length} relatório(s).`);
    } catch (err) {
      console.error(err);
      toast.error('Erro ao gerar o PDF mensal. Tente novamente.');
    } finally {
      setPdfGroup(null);
    }
  };

  const firstName = displayName.split(' ')[0];

  return (
    <>
      <title>Meus relatórios · Relatórios Mundial</title>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Eyebrow>Olá, {firstName}</Eyebrow>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Meus relatórios</h1>
        </div>
        <Link href="/novo-relatorio" className={buttonClasses('primary', 'md', 'max-md:hidden')}>
          <Plus className="size-4" aria-hidden /> Novo relatório
        </Link>
      </div>

      {/* Indicadores */}
      <section aria-label="Resumo" className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {reports === null && !loadError ? (
          Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px] rounded-2xl" />)
        ) : (
          <>
            <StatCard label="Total" value={stats.total} hint="relatórios registrados" icon={FileText} accent />
            <StatCard label="Este mês" value={stats.month} hint={monthLabel(monthKey(todayIso())!)} icon={CalendarCheck2} />
            <StatCard label="Chamados no mês" value={stats.monthCalls} hint={`${stats.month - stats.monthCalls} de rotina`} icon={Siren} />
            <StatCard label="Últimos 7 dias" value={stats.week} hint="atendimentos" icon={CalendarDays} />
          </>
        )}
      </section>

      {/* Filtros */}
      <Card className="mb-5 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nº, cliente ou cidade…"
              aria-label="Buscar relatórios"
              className={cn(inputClasses, 'h-11 pl-10')}
            />
          </div>
          <div role="radiogroup" aria-label="Tipo" className="grid h-11 shrink-0 grid-cols-3 rounded-xl border border-line bg-surface p-1">
            {(['all', 'rotina', 'chamado'] as TypeFilter[]).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={typeFilter === t}
                onClick={() => setTypeFilter(t)}
                className={cn('rounded-lg px-3 text-sm font-semibold capitalize transition-colors', typeFilter === t ? 'bg-white text-brand shadow-sm ring-1 ring-line' : 'text-ink-muted hover:text-ink')}
              >
                {t === 'all' ? 'Todos' : t}
              </button>
            ))}
          </div>
        </div>

        <div className="scrollbar-none -mx-3 mt-3 overflow-x-auto px-3 sm:-mx-4 sm:px-4">
          <div role="radiogroup" aria-label="Período" className="flex gap-2">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={period === p.value}
                onClick={() => setPeriod(p.value)}
                className={cn(
                  'h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors',
                  period === p.value ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-soft hover:border-brand/40 hover:text-brand',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {period === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
            <label className="text-[13px] font-semibold text-ink-soft">
              De
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={cn(inputClasses, 'mt-1 h-11')} />
            </label>
            <label className="text-[13px] font-semibold text-ink-soft">
              Até
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={cn(inputClasses, 'mt-1 h-11')} />
            </label>
          </div>
        )}
      </Card>

      {reports && hasFilters && (
        <div className="mb-4 flex items-center justify-between gap-3 text-sm">
          <p className="text-ink-muted" aria-live="polite">
            <strong className="text-ink">{filtered.length}</strong> de {reports.length} relatório(s)
          </p>
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="size-4" aria-hidden /> Limpar filtros
          </Button>
        </div>
      )}

      {/* Lista */}
      {loadError ? (
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <AlertCircle className="size-10 text-brand" aria-hidden />
          <p className="mt-3 font-semibold text-ink">{loadError}</p>
          <Button className="mt-5" variant="secondary" onClick={retry}>
            <RefreshCw className="size-4" aria-hidden /> Tentar novamente
          </Button>
        </Card>
      ) : reports === null ? (
        <div className="space-y-3" aria-busy>
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center px-6 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand">
            <FileText className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">{reports.length === 0 ? 'Nenhum relatório ainda' : 'Nada encontrado'}</h2>
          <p className="mt-1 max-w-sm text-sm text-ink-muted">
            {reports.length === 0 ? 'Crie seu primeiro boletim de manutenção — leva poucos minutos.' : 'Ajuste a busca ou os filtros para ver mais resultados.'}
          </p>
          {reports.length === 0 ? (
            <Link href="/novo-relatorio" className={buttonClasses('primary', 'md', 'mt-6')}><Plus className="size-4" aria-hidden /> Criar primeiro relatório</Link>
          ) : (
            <Button variant="secondary" className="mt-6" onClick={clearFilters}>Limpar filtros</Button>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const open = !collapsed.has(group.key);
            const calls = group.items.filter((r) => r.report_type === 'chamado').length;
            const panelId = `grupo-${group.key}`;
            return (
              <Card key={group.key} className="overflow-hidden">
                <div className="flex items-center gap-2 p-2 pr-3 sm:p-3 sm:pr-4">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left hover:bg-surface"
                  >
                    <ChevronDown className={cn('size-5 shrink-0 text-ink-muted transition-transform', !open && '-rotate-90')} aria-hidden />
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-ink">{group.label}</h2>
                      <p className="text-sm text-ink-muted">
                        {group.items.length} relatório{group.items.length !== 1 && 's'}
                        {calls > 0 && <> · {calls} chamado{calls !== 1 && 's'}</>}
                      </p>
                    </div>
                  </button>
                  {group.key !== 'sem-data' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={pdfGroup === group.key}
                      disabled={pdfGroup !== null}
                      onClick={() => handleMonthlyPdf(group.key, group.label, group.items)}
                      aria-label={`Baixar PDF de ${group.label}`}
                    >
                      {pdfGroup !== group.key && <FileDown className="size-4" aria-hidden />}
                      <span className="hidden sm:inline">{pdfGroup === group.key ? 'Gerando…' : 'PDF do mês'}</span>
                    </Button>
                  )}
                </div>

                {open && (
                  <ul id={panelId} className="divide-y divide-line border-t border-line">
                    {group.items.map((r) => (
                      <li key={r.id}>
                        <Link href={`/relatorio/${r.id}`} onPointerEnter={() => prefetchReport(r.id!)} onTouchStart={() => prefetchReport(r.id!)} onFocus={() => prefetchReport(r.id!)} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface/70 sm:gap-4 sm:px-5">
                          <div className="hidden w-16 shrink-0 text-center sm:block">
                            <p className="text-2xl font-bold leading-none tabular-nums text-ink">{r.date?.slice(8, 10)}</p>
                            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{monthLabel(monthKey(r.date) ?? '1-01').slice(0, 3)}</p>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <p className="truncate font-bold text-ink">{r.client_name || 'Cliente não informado'}</p>
                              <Badge tone={r.report_type === 'chamado' ? 'brand' : 'neutral'}>{r.report_type === 'chamado' ? 'Chamado' : 'Rotina'}</Badge>
                            </div>
                            <p className="mt-0.5 truncate text-sm text-ink-muted">
                              Nº {r.report_number || '—'}
                              <span className="sm:hidden"> · {formatDate(r.date)}</span>
                              {r.client_city && <> · {r.client_city}</>}
                            </p>
                          </div>
                          <ChevronRight className="size-5 shrink-0 text-ink-muted/60 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
