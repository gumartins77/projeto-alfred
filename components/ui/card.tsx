import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-line/80 bg-white shadow-card', className)} {...props} />;
}

interface SectionProps {
  id?: string;
  step?: number;
  title: string;
  description?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Seção numerada no estilo dos formulários Mundial. */
export function Section({ id, step, title, description, icon, actions, children, className }: SectionProps) {
  return (
    <Card className={cn('scroll-mt-24 p-4 sm:p-6', className)}>
      <section id={id} aria-labelledby={id ? `${id}-title` : undefined}>
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {(icon || step) && (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand">
                {icon ?? step}
              </span>
            )}
            <div className="min-w-0">
              <h2 id={id ? `${id}-title` : undefined} className="text-base font-bold text-ink sm:text-lg">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
            </div>
          </div>
          {actions}
        </header>
        {children}
      </section>
    </Card>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[11px] font-bold uppercase tracking-[0.08em] text-brand', className)}>{children}</p>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' | 'success' }) {
  const tones = {
    neutral: 'bg-surface text-ink-soft ring-line',
    brand: 'bg-brand-50 text-brand-700 ring-brand/15',
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
  };
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', tones[tone])}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-line/70', className)} aria-hidden />;
}

export function Spinner({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3" role="status">
      <span className="size-10 animate-spin rounded-full border-[3px] border-line border-t-brand" aria-hidden />
      <span className="text-sm text-ink-muted">{label}</span>
    </div>
  );
}
