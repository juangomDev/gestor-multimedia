import { sessionStore } from '../../core/auth/sessionStore';
import type { ApiError } from './apiError';
import type { Role } from '../../types/auth';

interface RawRefreshPayload {
  token?: string;
  accessToken?: string;
  user?: {
    id?: string;
    username?: string;
    role?: Role;
    isActive?: boolean;
    createdById?: string | null;
  };
}

const REFRESH_TIMEOUT_MS = 10_000;

/**
 * Gestor de cola única de refresco de token JWT y suscriptores de revocación/rotación (`401`).
 * Usa exclusivamente la cookie `HttpOnly` (`credentials: 'include'`), sin contraseñas en cliente,
 * sin `X-Refresh-Token` en JS y sin re-login silencioso.
 */
export class TokenRefreshQueue {
  private isRefreshing = false;
  private refreshSubscribers: Array<(token: string | null, error?: unknown) => void> = [];
  private unauthorizedListeners: Array<() => void> = [];
  private tokenRefreshedListeners: Array<(token: string) => void> = [];

  public onUnauthorized(listener: () => void): () => void {
    this.unauthorizedListeners.push(listener);
    return () => {
      this.unauthorizedListeners = this.unauthorizedListeners.filter((l) => l !== listener);
    };
  }

  public onTokenRefreshed(listener: (token: string) => void): () => void {
    this.tokenRefreshedListeners.push(listener);
    return () => {
      this.tokenRefreshedListeners = this.tokenRefreshedListeners.filter((l) => l !== listener);
    };
  }

  /** Revoca inmediatamente la sesión local y notifica a los suscriptores (ej. `401 SESSION_REVOKED`). */
  public forceUnauthorized(): void {
    sessionStore.saveSession(null);
    this.notifyUnauthorized();
  }

  private notifyUnauthorized(): void {
    this.unauthorizedListeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        console.warn('Error in onUnauthorized listener:', err);
      }
    });
  }

  private notifyTokenRefreshed(token: string): void {
    this.tokenRefreshedListeners.forEach((listener) => {
      try {
        listener(token);
      } catch (err) {
        console.warn('Error in onTokenRefreshed listener:', err);
      }
    });
  }

  private subscribeTokenRefresh(cb: (token: string | null, error?: unknown) => void): void {
    this.refreshSubscribers.push(cb);
  }

  private onRefreshed(token: string | null, error?: unknown): void {
    this.refreshSubscribers.forEach((cb) => cb(token, error));
    this.refreshSubscribers = [];
  }

  /**
   * Ejecuta o comparte un único `POST /api/v1/auth/refresh` usando cookies `HttpOnly`.
   * Si falla (HTTP sin TLS a los 15 min o cookie revocada), limpia sesión y notifica `onUnauthorized`.
   */
  public async refreshToken(refreshUrl: string): Promise<string> {
    if (this.isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        this.subscribeTokenRefresh((newToken, error) => {
          if (error || !newToken) {
            reject(error ?? new Error('Token refresh failed'));
          } else {
            resolve(newToken);
          }
        });
      });
    }

    this.isRefreshing = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);

    try {
      const refreshResponse = await fetch(refreshUrl, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
      });

      if (!refreshResponse.ok) {
        throw new Error(`Refresh failed with status ${refreshResponse.status}`);
      }

      const refreshData = (await refreshResponse.json()) as RawRefreshPayload;
      const newToken = refreshData.token ?? refreshData.accessToken;
      if (!newToken) {
        throw new Error('Refresh response missing token');
      }

      const activeSession = sessionStore.getSession();
      if (!activeSession) {
        const clearedErr = new Error('Session cleared during token refresh');
        this.isRefreshing = false;
        this.onRefreshed(null, clearedErr);
        throw clearedErr;
      }

      sessionStore.saveSession({
        token: newToken,
        user: refreshData.user ? { ...activeSession.user, ...refreshData.user } : activeSession.user,
      });

      this.isRefreshing = false;
      this.onRefreshed(newToken);
      this.notifyTokenRefreshed(newToken);
      return newToken;
    } catch (refreshErr) {
      const sessionWasCleared =
        refreshErr instanceof Error && refreshErr.message === 'Session cleared during token refresh';
      this.isRefreshing = false;
      this.onRefreshed(null, refreshErr);
      if (!sessionWasCleared) {
        sessionStore.saveSession(null);
        this.notifyUnauthorized();
      }
      throw refreshErr;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  public async handleTokenRefresh<T>(
    refreshUrl: string,
    retryOperation: () => Promise<T>,
    originalError: ApiError
  ): Promise<T> {
    try {
      await this.refreshToken(refreshUrl);
      return retryOperation();
    } catch {
      throw originalError;
    }
  }
}
