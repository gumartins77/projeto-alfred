'use client';

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, CheckCircle2, ClipboardCheck, FileDown, WifiOff } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { errorMessage, withNetworkRetry } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';

type Mode = 'signin' | 'signup' | 'forgot';

const COPY: Record<Mode, { title: string; subtitle: string; submit: string }> = {
  signin: { title: 'Entrar', subtitle: 'Acesse seus boletins de manutenção.', submit: 'Entrar' },
  signup: { title: 'Criar conta', subtitle: 'Leva menos de um minuto.', submit: 'Criar conta' },
  forgot: { title: 'Recuperar senha', subtitle: 'Enviaremos um link para você criar uma nova senha.', submit: 'Enviar link' },
};

export function Login() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    setPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!navigator.onLine) {
      setError('Você está sem internet. Conecte-se e tente novamente.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    const origin = window.location.origin;

    try {
      if (mode === 'signin') {
        const { error } = await withNetworkRetry(() => supabase.auth.signInWithPassword({ email: email.trim(), password }));
        if (error) throw error;
        // O AuthProvider detecta a sessão e as telas reagem sozinhas.
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${origin}/dashboard` },
        });
        if (error) throw error;
        setSuccess('Conta criada! Enviamos um e-mail de confirmação — clique no link para ativar seu acesso.');
        setMode('signin');
        setPassword('');
      } else {
        const { error } = await withNetworkRetry(() => supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${origin}/redefinir-senha` }));
        if (error) throw error;
        // Mensagem neutra: não revela se o e-mail existe ou não.
        setSuccess('Se houver uma conta com este e-mail, você receberá um link para redefinir a senha.');
      }
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível concluir. Tente novamente.'));
    } finally {
      setLoading(false);
    }
  };

  const copy = COPY[mode];

  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[1.05fr_1fr]">
      {/* Painel da marca (desktop) */}
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-white/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-52 -left-24 size-[28rem] rounded-full bg-brand-800/60" aria-hidden />
        <div className="relative flex items-center gap-3">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-white shadow-lg">
            <img src="/logo.png" alt="" width={44} height={44} className="size-11" />
          </span>
          <span className="text-2xl font-bold tracking-tight">Mundial</span>
        </div>
        <div className="relative max-w-md">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/70">Boletim de manutenção</p>
          <h2 className="mt-3 text-4xl font-bold leading-tight">Relatórios de campo, do registro ao PDF em segundos.</h2>
          <ul className="mt-8 space-y-4 text-white/90">
            {[
              { icon: ClipboardCheck, text: 'Registre clientes, serviços, itens e peças em um só lugar.' },
              { icon: FileDown, text: 'Exporte PDFs individuais ou o fechamento do mês.' },
              { icon: WifiOff, text: 'Instale no celular e use mesmo com sinal fraco.' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15"><Icon className="size-4" aria-hidden /></span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/60">© {new Date().getFullYear()} Mundial S.A.</p>
      </aside>

      {/* Formulário */}
      <main id="conteudo" className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/logo.png" alt="" width={44} height={44} className="size-11" />
            <span className="leading-none">
              <span className="block text-xl font-bold text-ink-muted">Mundial</span>
              <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-brand">Relatórios</span>
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-ink">{copy.title}</h1>
          <p className="mt-1.5 text-ink-muted">{copy.subtitle}</p>

          {success && (
            <div role="status" className="mt-6 flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate={false}>
            {mode === 'signup' && (
              <InputField label="Nome completo" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" maxLength={120} placeholder="Como aparece nos relatórios" />
            )}

            <InputField label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" inputMode="email" placeholder="voce@empresa.com" />

            {mode !== 'forgot' && (
              <div>
                <div className="relative">
                  <InputField
                    label="Senha"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={mode === 'signup' ? 8 : undefined}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    hint={mode === 'signup' ? 'Mínimo de 8 caracteres.' : undefined}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-1.5 top-[1.95rem] rounded-lg p-2 text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {mode === 'signin' && (
                  <button type="button" onClick={() => switchMode('forgot')} className="mt-2 text-sm font-semibold text-brand hover:underline">
                    Esqueci minha senha
                  </button>
                )}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-xl border border-brand/20 bg-brand-50 px-3.5 py-3 text-sm font-medium text-brand-800">{error}</div>
            )}

            <Button type="submit" size="lg" loading={loading} className="w-full">{copy.submit}</Button>
          </form>

          <p className="mt-8 text-center text-sm text-ink-muted">
            {mode === 'signin' ? (
              <>Ainda não tem conta? <button type="button" onClick={() => switchMode('signup')} className="font-semibold text-brand hover:underline">Criar agora</button></>
            ) : (
              <>Já tem conta? <button type="button" onClick={() => switchMode('signin')} className="font-semibold text-brand hover:underline">Entrar</button></>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
