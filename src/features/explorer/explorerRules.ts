import {
  canWriteFolder as policyCanWriteFolder,
  canCreateChildFolder as policyCanCreateChildFolder,
  canDeleteOrEditFolder as policyCanDeleteOrEditFolder,
  canManageFolderShares as policyCanManageFolderShares,
  getAllowedChildFolderTypes as policyGetAllowedChildFolderTypes,
  getFolderDepth,
  getValidMoveFolderParents as policyGetValidMoveFolderParents,
} from '../../core/policies/folderAccessPolicy';
import { ACCEPTED_IMAGE_EXTENSIONS, isSupportedImageFile } from '../../services/imagesService';
import { ACCEPTED_TABLE_EXTENSIONS, isSupportedTableFile } from '../../services/tablesService';
import { isSupportedPdfFile } from '../../services/pdfsService';
import type { FolderCategory, FolderItem, MediaCategory } from '../../types/media';
import type { Role } from '../../types/auth';

/** Nombre de usuario de la cuenta de servicio pública del Widget Chat en `monolith-backend`. */
export const AI_MANAGER_USERNAME = 'ai_manager';

/** Límite máximo en bytes para imágenes y PDFs (50 MB). */
export const MAX_IMAGE_PDF_BYTES = 50 * 1024 * 1024;

/** Límite máximo en bytes para tablas `.csv`, `.xlsx`, `.json` (55 MB global en backend v2). */
export const MAX_TABLE_BYTES = 55 * 1024 * 1024;

/** Límite máximo de elementos por operación masiva en lote (`/bulk-move`, `/bulk-delete`). */
export const MAX_BULK_ITEMS = 50;

export interface FolderUploadConstraints {
  accept: string;
  maxBytes: number;
  maxSizeLabel: string;
  formatsLabel: string;
  artifactLabel: string;
  validateFile: (file: File) => boolean;
}

export interface CreateFolderGuardResult {
  allowed: boolean;
  reason: string | null;
}

/** Indica si la carpeta es la bóveda reservada del sistema (`shared`). */
export function isSystemFolder(folder: Pick<FolderItem, 'isSystem'> | null | undefined): boolean {
  return Boolean(folder?.isSystem);
}

/**
 * Protección obsoleta de v1 retirada en backend v2 (solo `isSystem` protege `shared`).
 * Se mantiene exportada retornando `false` por compatibilidad de firmas.
 */
export function isGeneralFolder(_folder: Pick<FolderItem, 'name'> | null | undefined): boolean {
  return false;
}

/** Permiso de escritura (`EDIT`/`ADMIN`) delegado 1:1 a `core/policies/folderAccessPolicy`. */
export function canWriteFolder(
  folder: FolderItem | null | undefined,
  userRole: Role | undefined,
  userId?: string
): boolean {
  if (!folder) return false;
  if (policyCanWriteFolder(folder, userRole)) return true;
  if (!folder.isSystem && !folder.myPermission && userId && (folder.userId === userId || folder.owner?.id === userId)) {
    return true;
  }
  return false;
}

/** Administración de entidad carpeta (renombrar/editar/eliminar): dueño del árbol o `ADMIN`. */
export function canManageFolderEntity(
  folder: FolderItem | null | undefined,
  userRole: Role | undefined,
  userId: string | undefined,
  allFolders: FolderItem[] = []
): boolean {
  return policyCanDeleteOrEditFolder(folder, userRole, userId, allFolders);
}

/** Gestión de shares: dueño del árbol o `ADMIN`, bloqueado en `shared` y TODOS sus hijos. */
export function canManageFolderShares(
  folder: FolderItem | null | undefined,
  userRole: Role | undefined,
  userId: string | undefined,
  allFolders: FolderItem[] = []
): boolean {
  return policyCanManageFolderShares(folder, allFolders, userRole, userId);
}

/** Evalúa creación de subcarpetas espejando `folder-hierarchy.helper.ts` del backend v2. */
export function canCreateChildFolder(
  activeFolder: FolderItem | null,
  allFolders: FolderItem[],
  userRole: Role | undefined,
  _userId?: string
): CreateFolderGuardResult {
  if (!activeFolder) {
    if (userRole === 'COLLABORATOR') {
      return {
        allowed: false,
        reason: 'Los colaboradores solo pueden crear subcarpetas dentro de carpetas con permiso de edición.',
      };
    }
    return { allowed: true, reason: null };
  }

  if (activeFolder.isSystem && userRole !== 'ADMIN') {
    return {
      allowed: false,
      reason: 'La bóveda compartida del sistema es de solo lectura.',
    };
  }

  if (activeFolder.type !== 'container') {
    return {
      allowed: false,
      reason: 'Solo las carpetas Contenedor admiten subcarpetas.',
    };
  }

  const depth = getFolderDepth(activeFolder.id, allFolders);
  if (depth >= 3) {
    return {
      allowed: false,
      reason: 'Profundidad máxima alcanzada (3 niveles). No se pueden crear más subcarpetas aquí.',
    };
  }

  if (!policyCanCreateChildFolder(activeFolder, depth, userRole)) {
    return {
      allowed: false,
      reason: 'Necesitas permiso de edición (EDIT) para crear subcarpetas aquí.',
    };
  }

  return { allowed: true, reason: null };
}

/** Tipos válidos al crear subcarpeta bajo `parentFolder` (solo `CONTAINER`, Nivel 3 sin `CONTAINER`). */
export function getAllowedChildFolderTypes(
  parentFolder: FolderItem | null,
  allFolders: FolderItem[] = []
): FolderCategory[] {
  const parentDepth = parentFolder ? getFolderDepth(parentFolder.id, allFolders) || 1 : 0;
  return policyGetAllowedChildFolderTypes(parentFolder, parentDepth);
}

/** Carpetas destino válidas para reubicar `folder` (`CONTAINER`, dueño del árbol, máx. 3 niveles). */
export function getValidMoveFolderParents(
  folder: FolderItem,
  allFolders: FolderItem[],
  userRole: Role | undefined,
  userId: string | undefined
): FolderItem[] {
  if (folder.isSystem) return [];
  return policyGetValidMoveFolderParents(folder, allFolders, userRole, userId);
}

/** Reconstruye la secuencia ordenada de migas de pan desde Nivel 1 hasta la carpeta actual. */
export function getBreadcrumbTrail(
  folderId: string | undefined,
  allFolders: FolderItem[]
): FolderItem[] {
  if (!folderId) return [];
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const trail: FolderItem[] = [];
  const visited = new Set<string>();
  let curr = byId.get(folderId);

  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    trail.unshift(curr);
    curr = curr.parentId ? byId.get(curr.parentId) : undefined;
  }
  return trail;
}

/** Restricciones de tipo MIME, extensiones y peso máximo alineadas con `monolith-backend` v2. */
export function getUploadConstraints(type: MediaCategory): FolderUploadConstraints {
  if (type === 'image') {
    return {
      accept: ACCEPTED_IMAGE_EXTENSIONS,
      maxBytes: MAX_IMAGE_PDF_BYTES,
      maxSizeLabel: '50 MB',
      formatsLabel: 'PNG, JPG, WebP, GIF o SVG',
      artifactLabel: 'imágenes',
      validateFile: isSupportedImageFile,
    };
  }
  if (type === 'table') {
    return {
      accept: ACCEPTED_TABLE_EXTENSIONS,
      maxBytes: MAX_TABLE_BYTES,
      maxSizeLabel: '55 MB',
      formatsLabel: 'CSV, XLSX o JSON',
      artifactLabel: 'tablas',
      validateFile: isSupportedTableFile,
    };
  }
  return {
    accept: '.pdf,application/pdf',
    maxBytes: MAX_IMAGE_PDF_BYTES,
    maxSizeLabel: '50 MB',
    formatsLabel: 'PDF',
    artifactLabel: 'documentos PDF',
    validateFile: isSupportedPdfFile,
  };
}
