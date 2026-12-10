import Link from 'next/link';
import { buttonClasses } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <img src="/logo.png" alt="" width={72} height={72} className="size-18 opacity-90" />
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.1em] text-brand">Erro 404</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">Página não encontrada</h1>
      <p className="mt-2 max-w-sm text-ink-muted">O endereço pode estar errado ou o relatório foi removido.</p>
      <Link href="/dashboard" className={buttonClasses('primary', 'md', 'mt-8')}>Voltar aos relatórios</Link>
    </main>
  );
}
