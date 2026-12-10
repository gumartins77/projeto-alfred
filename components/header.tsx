'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Download, FileText, LogOut, Plus, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePwa } from '@/components/pwa/pwa-provider';
import { InstallDialog } from '@/components/pwa/install-dialog';
import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { initials } from '@/lib/utils';

export function Header() {
  const { user, displayName, signOut } = useAuth();
  const { isStandalone, isIos, install } = usePwa();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showInstall, setShowInstall] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Fecha o menu ao clicar fora ou pressionar ESC.
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const handleInstall = async () => {
    setMenuOpen(false);
    const result = await install();
    if (result === 'unavailable') setShowInstall(true);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await signOut();
    router.replace('/');
  };

  const navLink = (href: string, label: string, Icon: typeof FileText) => {
    const active = pathname === href || (href === '/dashboard' && pathname.startsWith('/relatorio'));
    return (
      <Link
        href={href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors',
          active ? 'bg-brand-50 text-brand' : 'text-ink-muted hover:bg-surface hover:text-ink',
        )}
      >
        <Icon className="size-4" aria-hidden />
        {label}
      </Link>
    );
  };

  return (
    <>
      <header className="safe-top sticky top-0 z-50 border-b border-line/80 bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 rounded-xl focus-visible:ring-2 focus-visible:ring-brand/40" aria-label="Relatórios — início">
            <img src="/logo.png" alt="" width={36} height={36} className="size-9" />
            <span className="leading-none">
              <span className="block text-[17px] font-bold tracking-tight text-ink-muted">Mundial</span>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">Relatórios</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            {navLink('/dashboard', 'Meus relatórios', FileText)}
            {navLink('/novo-relatorio', 'Novo relatório', Plus)}
          </nav>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-2.5 transition-colors hover:bg-surface"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                {initials(displayName, '?')}
              </span>
              <span className="hidden max-w-36 truncate text-sm font-semibold text-ink sm:block">{displayName}</span>
              <ChevronDown className={cn('size-4 text-ink-muted transition-transform', menuOpen && 'rotate-180')} aria-hidden />
            </button>

            {menuOpen && (
              <div role="menu" className="toast-in absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-white shadow-xl shadow-ink/10">
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-sm font-bold text-ink">{displayName}</p>
                  <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                </div>
                <div className="p-1.5">
                  {!isStandalone && (
                    <button role="menuitem" type="button" onClick={handleInstall} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-surface">
                      <Download className="size-4 text-ink-muted" aria-hidden /> Instalar app
                    </button>
                  )}
                  <button role="menuitem" type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-brand hover:bg-brand-50">
                    <LogOut className="size-4" aria-hidden /> Sair
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Ação principal sempre à mão no celular */}
      {pathname === '/dashboard' && (
        <Link
          href="/novo-relatorio"
          aria-label="Novo relatório"
          className={buttonClasses('primary', 'lg', 'fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-40 size-14 rounded-2xl p-0 shadow-lg shadow-brand/30 md:hidden')}
        >
          <Plus className="size-6" aria-hidden />
        </Link>
      )}

      <InstallDialog open={showInstall} isIos={isIos} onClose={() => setShowInstall(false)} />
    </>
  );
}
