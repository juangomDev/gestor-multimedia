import type { Role } from '../../types/auth';
import type { FolderItem as Folder } from '../../types/media';
import { canWriteFolder, isTreeOwnerOrAdmin } from './folderAccessPolicy';

/**
 * Indica si el usuario puede eliminar un formulario o una de sus entradas
 * (`DELETE /api/v1/forms/:id` y `DELETE /api/v1/forms/entries/:id`).
 * Espejo 1:1 de `FolderAccessPolicy.canDeleteFormOrEntry` (solo dueño `MANAGER` del árbol o `ADMIN`).
 */
export function canDeleteFormOrEntry(
  folder: Folder | null | undefined,
  role?: Role,
  currentUserId?: string,
  allFolders: Folder[] = []
): boolean {
  if (role === 'ADMIN') return true;
  if (!folder) return false;
  return isTreeOwnerOrAdmin(folder, role, currentUserId, allFolders);
}

/**
 * Indica si el usuario puede despachar o reenviar webhooks de una entrada de formulario
 * (`POST /api/v1/forms/entries/:id/dispatch`). Exige permiso `EDIT` o `ADMIN`.
 */
export function canDispatchFormWebhook(
  folder: Folder | null | undefined,
  role?: Role
): boolean {
  return canWriteFolder(folder, role);
}
