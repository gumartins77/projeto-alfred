'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { WifiOff } from 'lucide-react';
import { useToast } from '@/components/ui/toast';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** Navegador ofereceu instalação nativa (Chrome/Edge/Android). */
  canPrompt: boolean;
  isStandalone: boolean;
  isIos: boolean;
  online: boolean;
  install: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

const PwaContext = createContext<PwaState | null>(null);

function subscribeOnline(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

function subscribeStandalone(cb: () => void) {
  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

const getStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const getIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function PwaProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const isStandalone = useSyncExternalStore(subscribeStandalone, getStandalone, () => false);
  const isIos = useSyncExternalStore(() => () => {}, getIos, () => false);

  // Captura o prompt de instalação nativo.
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      toast.success('App instalado! Você já pode abri-lo pela tela inicial.');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [toast]);

  // Registra o service worker e avisa quando há uma nova versão.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    let reloading = false;

    const promptUpdate = (worker: ServiceWorker) => {
      toast.show('Nova versão disponível.', {
        duration: 0,
        action: { label: 'Atualizar', onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) },
      });
    };

    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(worker);
          });
        });
        // Verifica atualizações quando o app volta ao primeiro plano.
        const onVisible = () => document.visibilityState === 'visible' && reg.update().catch(() => {});
        document.addEventListener('visibilitychange', onVisible);
      })
      .catch((err) => console.error('Falha ao registrar o service worker:', err));

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, [toast]);

  const install = useCallback(async () => {
    if (!deferred) return 'unavailable' as const;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    return outcome;
  }, [deferred]);

  const value = useMemo<PwaState>(
    () => ({ canPrompt: Boolean(deferred), isStandalone, isIos, online, install }),
    [deferred, isStandalone, isIos, online, install],
  );

  return (
    <PwaContext.Provider value={value}>
      {!online && (
        <div role="status" className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-ink px-4 py-2 text-sm font-medium text-white safe-top">
          <WifiOff className="size-4" aria-hidden />
          Você está offline — alterações não serão salvas até a conexão voltar.
        </div>
      )}
      {children}
    </PwaContext.Provider>
  );
}

export function usePwa(): PwaState {
  const ctx = useContext(PwaContext);
  if (!ctx) throw new Error('usePwa deve ser usado dentro de <PwaProvider>.');
  return ctx;
}
