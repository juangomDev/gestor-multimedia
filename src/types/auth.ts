import type { ApiUser } from './api';

/**
 * Roles jerárquicos del sistema RBAC en monolith-backend.
 */
export type Role = 'ADMIN' | 'MANAGER' | 'COLLABORATOR';

/**
 * Entidad de usuario del sistema sincronizada con el contrato OpenAPI (`ApiUser`).
 */
export interface User extends Partial<Omit<ApiUser, 'id' | 'username' | 'role' | 'isActive' | 'createdAt'>> {
  id: string;
  username: string;
  role: Role;
  isActive: boolean;
  createdById?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Sesión autenticada activa almacenada en el cliente.
 */
export interface UserSession {
  token: string;
  refreshToken?: string;
  user: {
    id: string;
    username: string;
    role: Role;
    isActive?: boolean;
    createdById?: string | null;
  };
}

/**
 * Credenciales requeridas para iniciar sesión (`POST /auth/login`).
 */
export interface LoginCredentials {
  username: string;
  password: string;
}

/**
 * Datos de entrada para registrar un nuevo usuario (`POST /users`).
 */
export interface CreateUserInput {
  username: string;
  password: string;
  role?: Role;
}

/**
 * Payload para cambio de contraseña propia (`PATCH /auth/password`).
 */
export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

/**
 * Respuesta del servidor tras actualizar la contraseña.
 */
export interface ChangePasswordResponse {
  message: string;
}

/**
 * Respuesta del servidor tras cerrar sesión (`POST /auth/logout`).
 */
export interface LogoutResponse {
  message: string;
}
