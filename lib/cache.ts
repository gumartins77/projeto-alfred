/**
 * Cache local (localStorage) para exibir dados na hora e atualizar em segundo plano
 * (stale-while-revalidate). As chaves sempre incluem o id do usuário, e tudo é
 * apagado no logout, para que um usuário nunca veja dados de outro no mesmo aparelho.
 */
const PREFIX = 'cache:v1:';
const MAX_DETAIL_ENTRIES = 40;

interface Entry<T> {
  t: number;
  v: T;
}

export function readCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Entry<T>).v : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ t: Date.now(), v: value } satisfies Entry<T>));
    pruneDetails();
  } catch {
    // Quota cheia ou modo privado: segue sem cache.
    clearCache();
  }
}

export function removeCache(key: string): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(PREFIX + key);
}

export function clearCache(): void {
  if (typeof window === 'undefined') return;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}

/** Mantém só os relatórios abertos mais recentemente. */
function pruneDetails() {
  const entries = Object.keys(localStorage)
    .filter((k) => k.startsWith(`${PREFIX}report:`))
    .map((k) => {
      try {
        return { k, t: (JSON.parse(localStorage.getItem(k) ?? '') as Entry<unknown>).t };
      } catch {
        return { k, t: 0 };
      }
    });
  if (entries.length <= MAX_DETAIL_ENTRIES) return;
  entries
    .sort((a, b) => a.t - b.t)
    .slice(0, entries.length - MAX_DETAIL_ENTRIES)
    .forEach(({ k }) => localStorage.removeItem(k));
}

export const cacheKeys = {
  list: (userId: string) => `list:${userId}`,
  report: (userId: string, id: string) => `report:${userId}:${id}`,
};
