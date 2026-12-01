import { apiClient, ApiError } from './apiClient';
import { storageService } from './storageService';
import { cleanBaseUrl } from '../utils/formatters';
import { parseHealthResponse } from '../core/contracts/v2Contracts';
import type { HealthResponse } from '../types/api';

/**
 * Servicio de diagnóstico del backend v2: salud (`GET /health`) y OpenAPI 3.1
 * (`GET /docs`, `GET /docs/json`).
 */
export class HealthService {
  /**
   * Consulta `GET /health` validando con Zod el contrato v2 (`database: { status, driver, latencyMs }`,
   * `uptimeSeconds`) y recuperando diagnósticos parciales ante `503 Service Unavailable`.
   */
  async checkHealth(): Promise<HealthResponse> {
    const start = performance.now();
    try {
      const raw = await apiClient.get<unknown>('/health', {
        skipAuth: true,
        timeoutMs: 5000,
      });
      const latencyMs = Math.round(performance.now() - start);
      const parsed = parseHealthResponse(raw);
      return {
        status: parsed.status === 'ok' ? 'ok' : 'degraded',
        db: parsed.database.status === 'connected' ? 'up' : 'down',
        database: parsed.database,
        uptimeSeconds: parsed.uptimeSeconds,
        uptime: parsed.uptimeSeconds,
        timestamp: parsed.timestamp,
        latencyMs,
      };
    } catch (err: unknown) {
      const latencyMs = Math.round(performance.now() - start);
      if (
        err instanceof ApiError &&
        err.status === 503 &&
        err.details &&
        typeof err.details === 'object'
      ) {
        try {
          const parsed = parseHealthResponse(err.details);
          return {
            status: parsed.status === 'ok' ? 'ok' : 'degraded',
            db: parsed.database.status === 'connected' ? 'up' : 'down',
            database: parsed.database,
            uptimeSeconds: parsed.uptimeSeconds,
            uptime: parsed.uptimeSeconds,
            timestamp: parsed.timestamp,
            latencyMs,
          };
        } catch {
          // Caer a respuesta degradada estándar
        }
      }
      return {
        status: 'degraded',
        db: 'down',
        database: { status: 'disconnected', driver: 'unknown', latencyMs: 0 },
        uptimeSeconds: 0,
        timestamp: new Date().toISOString(),
        latencyMs: 0,
      };
    }
  }

  /** Construye la URL absoluta de la consola interactiva Scalar (`/docs`). */
  getDocsUrl(): string {
    return `${cleanBaseUrl(storageService.getConfig().baseUrl)}/docs`;
  }

  /** Construye la URL absoluta de la especificación cruda OpenAPI 3.1 (`GET /docs/json`). */
  getOpenApiUrl(): string {
    return `${cleanBaseUrl(storageService.getConfig().baseUrl)}/docs/json`;
  }

  /** Descarga la especificación OpenAPI 3.1 cruda desde `GET /docs/json`. */
  async fetchOpenApiSpec(): Promise<Record<string, unknown>> {
    return apiClient.get<Record<string, unknown>>('/docs/json', {
      skipAuth: true,
      timeoutMs: 10000,
    });
  }
}

export const healthService = new HealthService();
