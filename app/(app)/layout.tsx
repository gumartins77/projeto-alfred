'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { Header } from '@/components/header';
import { Login } from '@/components/login';
import { Spinner } from '@/components/ui/card';

/** Todas as rotas deste grupo exigem login. */
export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) return <Spinner />;
  if (!user) return <Login />;

  return (
    <>
      <Header />
      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-12">
        {children}
      </main>
    </>
  );
}
