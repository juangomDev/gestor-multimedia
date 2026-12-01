import React, { useState, useEffect, useCallback, useMemo, useContext, useRef } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { sessionStore } from '../core/auth/sessionStore';
import { authService } from '../services/authService';
import { apiClient, ApiError } from '../services/apiClient';
import { AuthContext } from './authContextDef';
import type { LoginCredentials } from '../types/auth';

/**
 * Proveedor de autenticación estricta contra `monolith-backend` v2:
 * - Purga claves heredadas inseguras de `localStorage` al arrancar.
 * - Conserva el `accessToken` de 15 min exclusivamente en `sessionStorage` (por pestaña).
 * - Sin timer agresivo de 12 min ni re-login silencioso; renovación on-demand ante `401`
 *   cuando exista cookie `HttpOnly` válida, y cierre inmediato ante `SESSION_REVOKED`.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useContext(QueryClientContext);
  const authEpochRef = useRef(0);
  const [session, setSession] = useState(() => {
    sessionStore.purgeLegacyStorage();
    return authService.getSession();
  });
  const [isCheckingSession, setIsCheckingSession] = useState(() =>
    Boolean(authService.getSession()?.token)
  );

  const refreshProfile = useCallback(async () => {
    if (!authService.isAuthenticated()) return;
    const epoch = authEpochRef.current;
    const res = await authService.getMe();
    if (authEpochRef.current !== epoch) return;
    const freshSession = sessionStore.getSession();
    if (res?.user) {
      setSession((prev) => {
        const base = freshSession ?? prev;
        if (!base) return null;
        return { ...base, user: { ...base.user, ...res.user } };
      });
    }
  }, []);

  useEffect(() => {
    const unsubscribeUnauthorized = apiClient.onUnauthorized(() => {
      authEpochRef.current += 1;
      queryClient?.clear();
      setSession(null);
      setIsCheckingSession(false);
    });

    const unsubscribeTokenRefreshed = apiClient.onTokenRefreshed((newToken) => {
      setSession((prev) => (prev ? { ...prev, token: newToken } : null));
    });

    const cleanupListeners = () => {
      unsubscribeUnauthorized();
      unsubscribeTokenRefreshed();
    };

    const initialToken = authService.getSession()?.token ?? null;
    if (!initialToken) {
      return cleanupListeners;
    }

    let cancelled = false;
    const mountEpoch = authEpochRef.current;

    authService
      .getMe()
      .then((res) => {
        if (cancelled || authEpochRef.current !== mountEpoch) return;
        const freshSession = authService.getSession();
        if (res?.user) {
          setSession((prev) => {
            const base = freshSession ?? prev;
            if (!base) return null;
            return { ...base, user: { ...base.user, ...res.user } };
          });
        }
      })
      .catch((err: unknown) => {
        if (cancelled || authEpochRef.current !== mountEpoch) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          sessionStore.saveSession(null);
          queryClient?.clear();
          setSession(null);
        }
      })
      .finally(() => {
        if (!cancelled && authEpochRef.current === mountEpoch) {
          setIsCheckingSession(false);
        }
      });

    return () => {
      cancelled = true;
      cleanupListeners();
    };
  }, [queryClient]);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      authEpochRef.current += 1;
      const loginEpoch = authEpochRef.current;

      const newSession = await authService.login(credentials);
      if (authEpochRef.current !== loginEpoch) return;

      queryClient?.clear();

      let finalSession = newSession;
      if (authService.isAuthenticated()) {
        try {
          const me = await authService.getMe();
          if (authEpochRef.current !== loginEpoch) return;
          if (me?.user) {
            const freshSession = sessionStore.getSession() ?? newSession;
            finalSession = {
              ...freshSession,
              user: { ...freshSession.user, ...me.user },
            };
          }
        } catch {
          // Mantener sesión recién emitida por /login si /me falla transitoriamente
        }
      }

      if (authEpochRef.current !== loginEpoch) return;
      setSession(finalSession);
      setIsCheckingSession(false);
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    authEpochRef.current += 1;
    queryClient?.clear();
    setSession(null);
    setIsCheckingSession(false);
    await authService.logout();
    queryClient?.clear();
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user: session?.user || null,
      token: session?.token || null,
      isAuthenticated: Boolean(session?.token),
      isAdmin: session?.user?.role === 'ADMIN',
      isManager: session?.user?.role === 'MANAGER',
      isCheckingSession,
      login,
      logout,
      refreshProfile,
    }),
    [session, isCheckingSession, login, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
