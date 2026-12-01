import {
  sessionStore,
  SESSION_STORAGE_KEY,
  API_BASE_URL_STORAGE_KEY,
  VIEW_MODE_STORAGE_KEY,
  type ExplorerViewMode,
} from '../core/auth/sessionStore';
import { DEFAULT_LOCAL_API_BASE_URL } from '../core/config/env';
import type { ClientConfig } from '../types/api';
import type { UserSession } from '../types/auth';

export type { ExplorerViewMode };

/** Claves oficiales de almacenamiento de Bóveda v3 (cero secretos en `localStorage`). */
export const STORAGE_KEYS = {
  CONFIG: API_BASE_URL_STORAGE_KEY,
  AUTH_SESSION: SESSION_STORAGE_KEY,
  VIEW_MODE: VIEW_MODE_STORAGE_KEY,
} as const;

/** Configuración base por defecto de conectividad hacia `monolith-backend` v2. */
export const DEFAULT_CONFIG: ClientConfig = {
  baseUrl: import.meta.env?.VITE_API_BASE_URL || DEFAULT_LOCAL_API_BASE_URL,
};

/**
 * Fachada de persistencia delegada a `core/auth/sessionStore`:
 * - Sesión (`accessToken` 15 min + perfil) estrictamente en `sessionStorage`.
 * - Cero contraseñas, cero `refreshToken` y cero imports desde `context/`.
 */
export const storageService = {
  resetCache(): void {
    sessionStore.resetCache();
  },

  purgeLegacyStorage(): void {
    sessionStore.purgeLegacyStorage();
  },

  getConfig(): ClientConfig {
    return { baseUrl: sessionStore.getApiBaseUrl() };
  },

  saveConfig(config: Partial<ClientConfig>): ClientConfig {
    if (config.baseUrl !== undefined) {
      return { baseUrl: sessionStore.setApiBaseUrl(config.baseUrl) };
    }
    return this.getConfig();
  },

  onBaseUrlChange(listener: (baseUrl: string) => void): () => void {
    return sessionStore.onBaseUrlChange(listener);
  },

  getApiBaseUrl(): string {
    return sessionStore.getApiBaseUrl();
  },

  setApiBaseUrl(baseUrl: string): string {
    return sessionStore.setApiBaseUrl(baseUrl);
  },

  getSession(): UserSession | null {
    return sessionStore.getSession();
  },

  saveSession(session: UserSession | null): void {
    sessionStore.saveSession(session);
  },

  getToken(): string | null {
    return sessionStore.getToken();
  },

  saveToken(token: string): void {
    sessionStore.saveToken(token);
  },

  updateSessionUser(userData: Partial<UserSession['user']>): void {
    sessionStore.updateSessionUser(userData);
  },

  getViewMode(): ExplorerViewMode {
    return sessionStore.getViewMode();
  },

  setViewMode(mode: ExplorerViewMode): void {
    sessionStore.setViewMode(mode);
  },
};
