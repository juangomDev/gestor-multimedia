import { readAppEnv } from '../config/env';
import type { UserSession } from '../../types/auth';

/** Clave de sesión efímera en `sessionStorage` (solo `accessToken` 15 min + perfil). */
export const SESSION_STORAGE_KEY = 'boveda_session_v3';

/** Clave no secreta para URL base manual del servidor API en `localStorage`. */
export const API_BASE_URL_STORAGE_KEY = 'boveda_api_base_url';

/** Clave no secreta para modo de vista del explorador (`grid` | `list`). */
export const VIEW_MODE_STORAGE_KEY = 'boveda_view_mode';

/** Claves heredadas inseguras o v1/v2 que deben purgarse de `localStorage`. */
export const LEGACY_PURGED_LOCAL_KEYS = [
  'boveda_keep_alive_auth',
  'boveda_remember_me',
  'boveda_remembered_username',
  'dokploy_auth_session',
  'dokploy_config',
] as const;

export type ExplorerViewMode = 'grid' | 'list';

function stripTrailingSlashes(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

const baseUrlListeners = new Set<(baseUrl: string) => void>();
let cachedBaseUrl: string | null | undefined = undefined;
let cachedViewMode: ExplorerViewMode | undefined = undefined;

/**
 * Almacén de sesión y preferencias de Bóveda v3:
 * - Sesión (`accessToken` 15 min + `user`) estrictamente en `sessionStorage`.
 * - Cero contraseñas, cero `refreshToken` y cero sesiones en `localStorage`.
 * - Preserva `/api/v1` en `apiBaseUrl` (nunca recorta prefijos de proxy inverso).
 */
export const sessionStore = {
  /** Purga claves heredadas inseguras de `localStorage` (contraseñas Base64 y sesión legacy). */
  purgeLegacyStorage(): void {
    if (typeof localStorage === 'undefined') return;
    for (const key of LEGACY_PURGED_LOCAL_KEYS) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Entorno restringido
      }
    }
  },

  /** Limpia la caché en memoria de preferencias (útil en tests). */
  resetCache(): void {
    cachedBaseUrl = undefined;
    cachedViewMode = undefined;
  },

  /** Devuelve la URL base activa del backend sin recortar `/api/v1`. */
  getApiBaseUrl(): string {
    if (cachedBaseUrl === undefined) {
      try {
        const stored =
          typeof localStorage !== 'undefined'
            ? localStorage.getItem(API_BASE_URL_STORAGE_KEY)
            : null;
        cachedBaseUrl = stored && stored.trim() ? stripTrailingSlashes(stored) : null;
      } catch {
        cachedBaseUrl = null;
      }
    }
    return cachedBaseUrl || stripTrailingSlashes(readAppEnv().apiBaseUrl);
  },

  /** Guarda y notifica una nueva URL base del servidor API (dato no secreto). */
  setApiBaseUrl(rawUrl: string): string {
    const cleaned = stripTrailingSlashes(rawUrl) || stripTrailingSlashes(readAppEnv().apiBaseUrl);
    const previous = this.getApiBaseUrl();
    cachedBaseUrl = cleaned;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(API_BASE_URL_STORAGE_KEY, cleaned);
      }
    } catch {
      // Entorno restringido
    }
    if (cleaned !== previous) {
      baseUrlListeners.forEach((listener) => listener(cleaned));
    }
    return cleaned;
  },

  /** Suscribe un listener a cambios de `apiBaseUrl` (ej. reconexión SSE). */
  onBaseUrlChange(listener: (baseUrl: string) => void): () => void {
    baseUrlListeners.add(listener);
    return () => {
      baseUrlListeners.delete(listener);
    };
  },

  /** Recupera la sesión efímera actual desde `sessionStorage`. */
  getSession(): UserSession | null {
    try {
      if (typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<UserSession>;
      if (!parsed?.token || !parsed?.user) return null;
      return { token: parsed.token, user: parsed.user };
    } catch {
      return null;
    }
  },

  /**
   * Persiste `{ token, user }` únicamente en `sessionStorage` o borra la sesión si es `null`.
   * Nunca guarda `refreshToken` ni contraseñas.
   */
  saveSession(session: UserSession | null): void {
    try {
      if (typeof sessionStorage === 'undefined') return;
      if (!session) {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
        return;
      }
      const sanitized: UserSession = {
        token: session.token,
        user: session.user,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Entorno restringido
    }
  },

  /** Devuelve el `accessToken` JWT de 15 min o `null`. */
  getToken(): string | null {
    return this.getSession()?.token ?? null;
  },

  /** Actualiza el `accessToken` solo si existe sesión activa (evita resurrección tras logout). */
  saveToken(token: string): void {
    const current = this.getSession();
    if (!current) return;
    this.saveSession({ token, user: current.user });
  },

  /** Mezcla cambios de perfil del usuario en la sesión activa. */
  updateSessionUser(userData: Partial<UserSession['user']>): void {
    const current = this.getSession();
    if (!current) return;
    this.saveSession({
      token: current.token,
      user: { ...current.user, ...userData },
    });
  },

  /** Lee el modo de vista del explorador (`grid` | `list`). */
  getViewMode(): ExplorerViewMode {
    if (cachedViewMode === undefined) {
      try {
        const raw =
          typeof localStorage !== 'undefined'
            ? localStorage.getItem(VIEW_MODE_STORAGE_KEY)
            : null;
        cachedViewMode = raw === 'list' ? 'list' : 'grid';
      } catch {
        cachedViewMode = 'grid';
      }
    }
    return cachedViewMode;
  },

  /** Persiste el modo de vista del explorador (`grid` | `list`). */
  setViewMode(mode: ExplorerViewMode): void {
    cachedViewMode = mode;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
      }
    } catch {
      // Entorno restringido
    }
  },
};
