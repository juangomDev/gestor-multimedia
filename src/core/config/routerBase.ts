/** Prefijo público por defecto de Bóveda en desarrollo y producción. */
export const DEFAULT_BASE_PATH = '/boveda/';

/**
 * Normaliza un prefijo de despliegue para Vite (`base`), garantizando
 * siempre barra inicial y barra final (ej. `/boveda/` o `/`).
 */
export function normalizeViteBase(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return DEFAULT_BASE_PATH;
  const cleaned = trimmed.replace(/^\/+|\/+$/g, '');
  return cleaned ? `/${cleaned}/` : '/';
}

/**
 * Normaliza el `basename` de React Router v7 eliminando la barra final
 * (ej. `/boveda/` -> `/boveda`) para evitar pantalla en blanco al abrir
 * `/boveda` sin barra final.
 */
export function resolveRouterBasename(baseUrl?: string | null): string {
  const trimmed = (baseUrl ?? '').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  if (!withoutTrailing) return '/';
  return withoutTrailing.startsWith('/') ? withoutTrailing : `/${withoutTrailing}`;
}

/**
 * Resuelve la URL de un asset estático (ej. `VITE_REPORT_LOGO_URL`) respetando
 * el `BASE_URL` activo sin duplicar el prefijo ni alterar URLs absolutas HTTP(S)/data.
 */
export function resolveAppAssetUrl(rawUrl: string, baseUrl: string = DEFAULT_BASE_PATH): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;

  const normalizedBase = normalizeViteBase(baseUrl);
  if (normalizedBase === '/') {
    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  }
  if (trimmed.startsWith(normalizedBase)) {
    return trimmed;
  }
  const relative = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${relative}`;
}

/**
 * Calcula la redirección `302` cuando un cliente solicita la subruta base
 * sin barra final (ej. `/boveda` o `/boveda?x=1` -> `/boveda/?x=1`).
 */
export function computeSubpathRedirect(
  requestUrl: string | undefined,
  viteBase: string
): string | null {
  if (!requestUrl) return null;
  const normalizedBase = normalizeViteBase(viteBase);
  if (normalizedBase === '/') return null;

  const barePrefix = normalizedBase.slice(0, -1); // '/boveda'
  const qIndex = requestUrl.indexOf('?');
  const pathname = qIndex === -1 ? requestUrl : requestUrl.slice(0, qIndex);
  const query = qIndex === -1 ? '' : requestUrl.slice(qIndex);

  if (pathname === barePrefix) {
    return `${normalizedBase}${query}`;
  }
  return null;
}
