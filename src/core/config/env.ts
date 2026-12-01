import { normalizeViteBase, resolveRouterBasename } from './routerBase';

/** URL base por defecto del backend en desarrollo local (`monolith-backend` v2). */
export const DEFAULT_LOCAL_API_BASE_URL = 'http://localhost:8080';

/**
 * Configuración de entorno tipada del cliente Bóveda v3.
 * Centraliza el acceso a `import.meta.env` y nunca recorta `/api/v1`.
 */
export interface AppEnvConfig {
  apiBaseUrl: string;
  basePath: string;
  routerBasename: string;
  reportLogoUrl: string;
}

/** Lee y normaliza las variables de entorno de Vite para Bóveda. */
export function readAppEnv(): AppEnvConfig {
  const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
  const rawApi = (env.VITE_API_BASE_URL ?? '').trim();
  const basePath = normalizeViteBase(env.BASE_URL || env.VITE_BASE_PATH);
  return {
    apiBaseUrl: rawApi || DEFAULT_LOCAL_API_BASE_URL,
    basePath,
    routerBasename: resolveRouterBasename(basePath),
    reportLogoUrl: (env.VITE_REPORT_LOGO_URL ?? '').trim(),
  };
}
