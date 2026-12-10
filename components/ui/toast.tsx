'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from './cn';

type ToastKind = 'success' | 'error' | 'info';
interface ToastAction { label: string; onClick: () => void }
interface Toast { id: number; kind: ToastKind; message: string; action?: ToastAction; duration: number }

interface ToastApi {
  show: (message: string, opts?: { kind?: ToastKind; action?: ToastAction; duration?: number }) => number;
  success: (message: string) => number;
  error: (message: string) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const ICONS = { success: CheckCircle2, error: AlertCircle, info: Info };
const STYLES: Record<ToastKind, string> = {
  success: 'text-emerald-600',
  error: 'text-brand',
  info: 'text-ink-muted',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const show = useCallback<ToastApi['show']>((message, opts = {}) => {
    const id = nextId.current++;
    const toast: Toast = { id, message, kind: opts.kind ?? 'info', action: opts.action, duration: opts.duration ?? (opts.kind === 'error' ? 7000 : 4000) };
    setToasts((list) => [...list.slice(-3), toast]);
    if (toast.duration > 0) setTimeout(() => dismiss(id), toast.duration);
    return id;
  }, [dismiss]);

  const api = useMemo<ToastApi>(() => ({
    show,
    dismiss,
    success: (m) => show(m, { kind: 'success' }),
    error: (m) => show(m, { kind: 'error' }),
  }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(4.75rem+env(safe-area-inset-top))] z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
      >
        {/* No topo, logo abaixo do header: nunca cobre a barra de salvar do formulário. */}
        {toasts.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-white p-3.5 pr-2 text-sm shadow-lg shadow-ink/10"
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', STYLES[t.kind])} aria-hidden />
              <p className="flex-1 pt-0.5 text-ink">{t.message}</p>
              {t.action && (
                <button
                  type="button"
                  onClick={() => { t.action!.onClick(); dismiss(t.id); }}
                  className="shrink-0 rounded-lg px-2.5 py-1 font-semibold text-brand hover:bg-brand-50"
                >
                  {t.action.label}
                </button>
              )}
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Fechar aviso" className="shrink-0 rounded-lg p-1 text-ink-muted hover:bg-surface">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de <ToastProvider>.');
  return ctx;
}
