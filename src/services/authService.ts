import { apiClient } from './apiClient';
import { storageService } from './storageService';
import type {
  LoginCredentials,
  UserSession,
  User,
  CreateUserInput,
  ChangePasswordInput,
  ChangePasswordResponse,
  LogoutResponse,
} from '../types/auth';

type RawLoginResponse = Partial<UserSession> & { accessToken?: string };

/**
 * Servicio de autenticación 100 % real contra `monolith-backend` v2.
 * Guarda únicamente `{ token, user }` en `sessionStorage` (cero contraseñas, cero `refreshToken` en JS).
 */
export class AuthService {
  /** Inicia sesión con `POST /api/v1/auth/login` y persiste la sesión efímera en `sessionStorage`. */
  async login(credentials: LoginCredentials): Promise<UserSession> {
    const raw = await apiClient.post<RawLoginResponse>('/api/v1/auth/login', credentials, {
      skipAuth: true,
      credentials: 'include',
    });

    const token = raw.token ?? raw.accessToken;
    if (!token || !raw.user) {
      throw new Error('Respuesta de autenticación inválida del servidor');
    }

    const session: UserSession = { token, user: raw.user };
    storageService.saveSession(session);
    return session;
  }

  /** Crea un usuario respetando la jerarquía RBAC (`POST /api/v1/users`). */
  async createUser(input: CreateUserInput): Promise<{ user: User }> {
    return apiClient.post<{ user: User }>('/api/v1/users', input);
  }

  /** Obtiene el perfil autenticado actual (`GET /api/v1/auth/me`) y sincroniza el usuario en sesión. */
  async getMe(): Promise<{ user: User }> {
    const res = await apiClient.get<{ user: User }>('/api/v1/auth/me');
    if (res.user) {
      storageService.updateSessionUser(res.user);
    }
    return res;
  }

  /**
   * Cambia la contraseña del usuario autenticado (`PATCH /api/v1/auth/password`).
   * En backend v2 esta operación revoca todas las sesiones y limpia la cookie `refreshToken`.
   */
  async changePassword(input: ChangePasswordInput): Promise<ChangePasswordResponse> {
    return apiClient.patch<ChangePasswordResponse>('/api/v1/auth/password', input);
  }

  /** Cierra la sesión en el backend (`POST /api/v1/auth/logout`) y limpia `sessionStorage`. */
  async logout(): Promise<void> {
    const token = storageService.getToken();
    storageService.saveSession(null);

    if (token) {
      try {
        await apiClient.post<LogoutResponse>('/api/v1/auth/logout', undefined, {
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.warn('Server logout failed or offline:', err);
      }
    }
  }

  getSession(): UserSession | null {
    return storageService.getSession();
  }

  isAuthenticated(): boolean {
    return Boolean(storageService.getToken());
  }

  isAdmin(): boolean {
    return this.getSession()?.user?.role === 'ADMIN';
  }
}

/** Instancia singleton del servicio de autenticación. */
export const authService = new AuthService();
