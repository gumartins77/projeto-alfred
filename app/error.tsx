'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.1em] text-brand">Algo deu errado</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">Não foi possível carregar esta tela</h1>
      <p className="mt-2 max-w-sm text-ink-muted">Tente novamente. Se o problema continuar, verifique sua conexão.</p>
      <Button className="mt-8" onClick={reset}>Tentar novamente</Button>
    </main>
  );
}
