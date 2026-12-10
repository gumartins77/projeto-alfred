'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/utils';
import { Button, buttonClasses } from '@/components/ui/button';
import { InputField } from '@/components/ui/field';
import { Card, Spinner } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';

export default function RedefinirSenha() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setError('As senhas não coincidem.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      setError(errorMessage(error));
      return;
    }
    toast.success('Senha atualizada com sucesso.');
    router.replace('/dashboard');
  };

  if (loading) return <Spinner />;

  return (
    <main id="conteudo" className="flex flex-1 items-center justify-center px-5 py-10">
      <Card className="w-full max-w-sm p-6 sm:p-8">
        <img src="/logo.png" alt="" width={44} height={44} className="size-11" />
        {user ? (
          <>
            <h1 className="mt-5 text-2xl font-bold text-ink">Nova senha</h1>
            <p className="mt-1 text-sm text-ink-muted">Escolha uma senha com pelo menos 8 caracteres.</p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <InputField label="Nova senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
              <InputField label="Confirmar senha" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" error={error ?? undefined} />
              <Button type="submit" size="lg" loading={saving} className="w-full">Salvar nova senha</Button>
            </form>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-2xl font-bold text-ink">Link inválido ou expirado</h1>
            <p className="mt-1 text-sm text-ink-muted">Solicite um novo link de recuperação na tela de login.</p>
            <Link href="/" className={buttonClasses('primary', 'md', 'mt-6 w-full')}>Ir para o login</Link>
          </>
        )}
      </Card>
    </main>
  );
}
