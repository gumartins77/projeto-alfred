'use client';

import { useEffect, useRef } from 'react';
import { Share, PlusSquare, MoreVertical, X, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Instruções de instalação para navegadores sem prompt nativo (Safari/iOS, Firefox…). */
export function InstallDialog({ open, isIos, onClose }: { open: boolean; isIos: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const steps = isIos
    ? [
        { icon: Share, text: <>Toque em <strong>Compartilhar</strong> na barra do Safari.</> },
        { icon: PlusSquare, text: <>Escolha <strong>Adicionar à Tela de Início</strong>.</> },
        { icon: Smartphone, text: <>Confirme em <strong>Adicionar</strong>. Pronto!</> },
      ]
    : [
        { icon: MoreVertical, text: <>Abra o <strong>menu do navegador</strong> (⋮ ou ⋯).</> },
        { icon: PlusSquare, text: <>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</> },
        { icon: Smartphone, text: <>Confirme a instalação.</> },
      ];

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="install-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-sm"
    >
      <div className="relative p-6">
        <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 rounded-lg p-2 text-ink-muted hover:bg-surface">
          <X className="size-5" />
        </button>
        <img src="/icon-192.png" alt="" width={56} height={56} className="size-14 rounded-2xl border border-line" />
        <h2 id="install-title" className="mt-4 text-lg font-bold">Instale o app de Relatórios</h2>
        <p className="mt-1 text-sm text-ink-muted">Acesso rápido pela tela inicial, em tela cheia e funcionando mesmo com sinal fraco.</p>
        <ol className="mt-5 space-y-3">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
        <Button className="mt-6 w-full" onClick={onClose}>Entendi</Button>
      </div>
    </dialog>
  );
}
