import type { Role } from '../../types/auth';
import type { FolderItem as Folder } from '../../types/media';
import { canWriteFolder, isTreeOwnerOrAdmin } from './folderAccessPolicy';

/**
 * Indica si el usuario puede eliminar un formulario o una de sus entradas
 * (`DELETE /forms/:id` y `DELETE /forms/entries/:id`).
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
 * Indica si el usuario puede dictaminar (resolver) entradas pendientes de un formulario
 * (`PATCH /forms/entries/:id/resolve`). Espejo 1:1 de `FolderAccessPolicy.canResolveFormEntries`
 * (permite `RESOLVE`, `EDIT` o `ADMIN`).
 */
export function canResolveFormEntries(
  folder: Folder | null | undefined,
  role?: Role
): boolean {
  if (!folder) return false;
  if (role === 'ADMIN') return true;
  if (folder.isSystem) return false;
  return (
    folder.myPermission === 'RESOLVE' ||
    folder.myPermission === 'EDIT' ||
    folder.myPermission === 'ADMIN'
  );
}

/**
 * Indica si el usuario puede despachar o reenviar webhooks de una entrada de formulario
 * (`POST /forms/entries/:id/dispatch`). Exige permiso `EDIT` o `ADMIN`.
 */
export function canDispatchFormWebhook(
  folder: Folder | null | undefined,
  role?: Role
): boolean {
  return canWriteFolder(folder, role);
}
