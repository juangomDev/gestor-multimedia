import { describe, it, expect, beforeEach } from 'vitest';
import {
  sessionStore,
  SESSION_STORAGE_KEY,
  API_BASE_URL_STORAGE_KEY,
  LEGACY_PURGED_LOCAL_KEYS,
} from './sessionStore';

describe('core/auth/sessionStore (Zero-Secret en localStorage + accessToken 15m en sessionStorage)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    sessionStore.resetCache();
  });

  it('guarda sesión únicamente en sessionStorage y NUNCA persiste contraseñas, refreshToken ni sesión en localStorage', () => {
    sessionStore.saveSession({
      token: 'jwt-15m-token',
      user: { id: 'u-1', username: 'admin', role: 'ADMIN', isActive: true },
    });

    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem('dokploy_auth_session')).toBeNull();
    expect(localStorage.getItem('boveda_keep_alive_auth')).toBeNull();
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toContain('jwt-15m-token');
    expect(sessionStore.getToken()).toBe('jwt-15m-token');
  });

  it('purga claves heredadas inseguras (boveda_keep_alive_auth, dokploy_auth_session, dokploy_config) de localStorage', () => {
    for (const key of LEGACY_PURGED_LOCAL_KEYS) {
      localStorage.setItem(key, 'legacy-value');
    }

    sessionStore.purgeLegacyStorage();

    for (const key of LEGACY_PURGED_LOCAL_KEYS) {
      expect(localStorage.getItem(key)).toBeNull();
    }
  });

  it('preserva /api/v1 en apiBaseUrl (nunca recorta el prefijo del proxy inverso)', () => {
    const saved = sessionStore.setApiBaseUrl('http://divulgacion.ine.gob.ve/api/v1/');
    expect(saved).toBe('http://divulgacion.ine.gob.ve/api/v1');
    expect(localStorage.getItem(API_BASE_URL_STORAGE_KEY)).toBe(
      'http://divulgacion.ine.gob.ve/api/v1'
    );
  });

  it('no resucita sesión si saveToken se llama tras cerrar sesión', () => {
    sessionStore.saveSession(null);
    sessionStore.saveToken('late-rotated-token');
    expect(sessionStore.getSession()).toBeNull();
    expect(sessionStore.getToken()).toBeNull();
  });
});
