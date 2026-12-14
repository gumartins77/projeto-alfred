import type { User } from '@supabase/supabase-js';

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** Data local (não UTC) no formato YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Converte "YYYY-MM-DD" (ou ISO completo) em "DD/MM/YYYY" sem sofrer com fuso horário. */
export function formatDate(value?: string | null): string {
  if (!value) return '';
  const [y, m, d] = value.split('T')[0].split('-');
  if (y && m && d) return `${d}/${m}/${y}`;
  return value;
}

/** "HH:MM:SS" → "HH:MM" */
export function formatTime(value?: string | null): string {
  return value ? value.slice(0, 5) : '';
}

export function monthKey(isoDate: string): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate ?? '');
  return match ? `${match[1]}-${match[2]}` : null;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1] ?? ''} ${y}`;
}

export function userDisplayName(user: User | null | undefined): string {
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string };
  return (meta.full_name || meta.name || user?.email?.split('@')[0] || 'Usuário').trim();
}

export function initials(name: string, fallback = 'RA'): string {
  const result = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .replace(/[^A-Z]/g, '');
  return result || fallback;
}

export function formatNumber(value?: number | null): string {
  return value === null || value === undefined ? '' : value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

/** Normaliza texto para busca: minúsculas e sem acentos. */
export function normalizeSearch(value?: string | null): string {
  return (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function slugify(value: string): string {
  return normalizeSearch(value).replace(/[^a-z0-9_-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

export function newKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

export function errorMessage(error: unknown, fallback = 'Ocorreu um erro inesperado.'): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return translateError(error.message) ?? error.message;
  }
  return fallback;
}

// Chrome: "Failed to fetch" · Firefox: "NetworkError…" · Safari/iOS: "Load failed" · timeouts do gateway.
const NETWORK_ERROR_RE = /failed to fetch|networkerror|network request failed|load failed|timed? ?out|fetch failed|50[234]/i;

export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { name?: string; message?: string; status?: number };
  return e.name === 'AuthRetryableFetchError' || e.name === 'TypeError' || NETWORK_ERROR_RE.test(e.message ?? '') || (e.status ?? 0) >= 502;
}

/**
 * Repete uma operação apenas quando a falha é de rede (sinal fraco, servidor acordando).
 * Use só em operações seguras de repetir, como login — nunca em inserts.
 */
export async function withNetworkRetry<T extends { error: unknown }>(op: () => Promise<T>, attempts = 3): Promise<T> {
  let result = await op();
  for (let i = 1; i < attempts && result.error && isNetworkError(result.error); i += 1) {
    await new Promise((r) => setTimeout(r, 800 * i));
    result = await op();
  }
  return result;
}

const ERROR_TRANSLATIONS: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.'],
  [/user already registered/i, 'Já existe uma conta com este e-mail.'],
  [/password should be at least/i, 'A senha deve ter pelo menos 8 caracteres.'],
  [/rate limit|too many requests/i, 'Muitas tentativas. Aguarde alguns minutos e tente novamente.'],
  [NETWORK_ERROR_RE, 'Não foi possível falar com o servidor. Verifique sua internet e tente novamente.'],
  [/jwt expired|refresh token/i, 'Sua sessão expirou. Entre novamente.'],
];

function translateError(message: string): string | null {
  return ERROR_TRANSLATIONS.find(([re]) => re.test(message))?.[1] ?? null;
}
