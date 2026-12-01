import { apiClient } from './apiClient';
import { parseBulkResponse } from '../core/contracts/v2Contracts';
import type { BulkActionReport } from '../types/media';

/**
 * Servicio sin estado para la ejecución masiva en lote sobre imágenes, tablas y PDFs
 * (`/bulk-delete` y `/bulk-move`, hasta 50 IDs por petición), validando `{ deletedCount }`
 * y `{ movedCount }` de `monolith-backend` v2 con Zod.
 */
export class BulkService {
  async bulkDeleteImages(ids: string[]): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/images/bulk-delete', { ids });
    return parseBulkResponse(raw, ids.length, ids);
  }

  async bulkMoveImages(ids: string[], targetFolderId: string): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/images/bulk-move', {
      ids,
      targetFolderId,
    });
    return parseBulkResponse(raw, ids.length, ids);
  }

  async bulkDeleteTables(ids: string[]): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/tables/bulk-delete', { ids });
    return parseBulkResponse(raw, ids.length, ids);
  }

  async bulkMoveTables(ids: string[], targetFolderId: string): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/tables/bulk-move', {
      ids,
      targetFolderId,
    });
    return parseBulkResponse(raw, ids.length, ids);
  }

  async bulkDeletePdfs(ids: string[]): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/pdfs/bulk-delete', { ids });
    return parseBulkResponse(raw, ids.length, ids);
  }

  async bulkMovePdfs(ids: string[], targetFolderId: string): Promise<BulkActionReport> {
    if (!ids || ids.length === 0) {
      return { totalRequested: 0, processedCount: 0, successful: [], failed: [] };
    }
    const raw = await apiClient.post<unknown>('/api/v1/pdfs/bulk-move', {
      ids,
      targetFolderId,
    });
    return parseBulkResponse(raw, ids.length, ids);
  }
}

/** Instancia singleton del servicio de acciones en lote. */
export const bulkService = new BulkService();
