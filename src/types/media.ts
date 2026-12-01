import type { ApiImage, ApiTable, ApiFolder, MetadataCard } from './api';

/**
 * Categoría de activo multimedia gestionado en la plataforma.
 */
export type MediaCategory = 'image' | 'table' | 'pdf';

/**
 * Tipo de carpeta soportado en la jerarquía de 3 niveles (`CONTAINER` en Nivel 1, o especializada en Niveles 2 y 3).
 */
export type FolderCategory = MediaCategory | 'container';

/**
 * Ficha técnica semántica para imágenes (`PATCH /api/v1/images/:id/metadata`).
 */
export interface ImageMetadataCard {
  title?: string;
  alt?: string;
  description?: string;
  tags?: string[];
  custom?: Record<string, string>;
}

/**
 * Representación de una imagen en el catálogo frontend, extendiendo el contrato OpenAPI (`ApiImage`).
 */
export interface ImageItem extends Partial<Omit<ApiImage, 'id' | 'shortCode' | 'originalName' | 'mimeType' | 'sizeBytes' | 'url' | 'createdAt' | 'metadataCard'>> {
  id: string;
  shortCode: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  urlWithVersion?: string;
  width?: number | null;
  height?: number | null;
  metadataCard?: ImageMetadataCard | null;
  createdAt: string;
  updatedAt?: string;
  folderId?: string | null;
}

/**
 * Representación de un dataset/tabla en el catálogo frontend, extendiendo el contrato OpenAPI (`ApiTable`).
 */
export interface TableItem extends Partial<Omit<ApiTable, 'id' | 'shortCode' | 'tableName' | 'rowCount' | 'sizeBytes' | 'url' | 'createdAt' | 'columnsSchema' | 'metadataCard'>> {
  id: string;
  shortCode: string;
  tableName: string;
  rowCount: number;
  columns?: string[];
  sizeBytes: number;
  url: string;
  urlWithVersion?: string;
  /** Ficha técnica semántica del dataset tipada según OpenAPI 3.1. */
  metadataCard?: MetadataCard | Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
  folderId?: string | null;
}

/**
 * Representación de una carpeta o proyecto en el frontend, conectada al contrato OpenAPI (`ApiFolder`).
 */
export interface FolderItem extends Partial<Omit<ApiFolder, 'id' | 'name' | 'type' | 'createdAt' | 'myPermission'>> {
  id: string;
  name: string;
  type: FolderCategory;
  parentId?: string | null;
  isSystem?: boolean;
  children?: FolderItem[];
  color?: string | null;
  isPrivate?: boolean;
  itemCount?: number;
  userId?: string;
  owner?: {
    id?: string;
    username?: string;
  };
  myPermission?: 'ADMIN' | 'READ' | 'EDIT';
  isShared?: boolean;
  createdAt: string;
}

/**
 * Reporte de ejecución devuelto por operaciones masivas en lote (`/bulk-delete` y `/bulk-move`).
 */
export interface BulkActionReport {
  /** Cantidad total de identificadores solicitados en la operación. */
  totalRequested: number;
  /** Cantidad efectiva procesada por el backend v2 (`deletedCount` / `movedCount`). */
  processedCount?: number;
  /** Identificadores de activos procesados exitosamente. */
  successful: string[];
  /** Detalles de fallos individuales con el motivo del rechazo. */
  failed: Array<{
    id: string;
    reason: string;
  }>;
}

/**
 * Ficha técnica semántica para documentos PDF (`PATCH /api/v1/pdfs/:id/metadata`).
 */
export interface PdfMetadataCard {
  title?: string;
  description?: string;
  tags?: string[];
  keywords?: string[];
  summary?: string;
}

/**
 * Representación de un documento PDF en el catálogo frontend.
 */
export interface PdfItem {
  id: string;
  shortCode: string;
  originalName: string;
  sizeBytes: number;
  pageCount: number;
  isScanned?: boolean;
  folderId?: string | null;
  userId?: string | null;
  metadataCard?: PdfMetadataCard | null;
  createdAt: string;
  updatedAt?: string;
  url: string;
  urlWithVersion?: string;
}

