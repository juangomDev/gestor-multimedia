import type { Role } from '../../types/auth';
import type { FolderItem as Folder, FolderCategory as FolderType } from '../../types/media';

/** Profundidad máxima oficial del árbol de carpetas en `monolith-backend` v2. */
export const MAX_FOLDER_DEPTH = 3;

/**
 * Verifica si una carpeta pertenece a la bóveda de sistema `shared` (raíz o cualquier descendiente).
 * Espejo 1:1 de `FolderAccessPolicy.isInSystemVault` en `monolith-backend` v2.
 */
export function isInSystemVaultTree(folder: Folder | null | undefined, allFolders: Folder[]): boolean {
  if (!folder) return false;
  if (folder.isSystem) return true;
  if (allFolders.length === 0) return false;

  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const visited = new Set<string>([folder.id]);
  let currentParentId = folder.parentId ?? null;

  while (currentParentId && !visited.has(currentParentId)) {
    visited.add(currentParentId);
    const parent = byId.get(currentParentId);
    if (!parent) break;
    if (parent.isSystem) return true;
    currentParentId = parent.parentId ?? null;
  }
  return false;
}

/**
 * Resuelve el ID del propietario raíz del árbol al que pertenece `folder`.
 */
export function resolveTreeRootOwnerId(folder: Folder, allFolders: Folder[] = []): string | null {
  if (allFolders.length === 0) return folder.userId ?? folder.owner?.id ?? null;
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const visited = new Set<string>([folder.id]);
  let current: Folder = folder;

  while (current.parentId && !visited.has(current.parentId)) {
    visited.add(current.parentId);
    const parent = byId.get(current.parentId);
    if (!parent) break;
    current = parent;
  }
  return current.userId ?? current.owner?.id ?? null;
}

/** Indica si el usuario es propietario raíz del árbol o `ADMIN`. */
export function isTreeOwnerOrAdmin(
  folder: Folder | null | undefined,
  role?: Role,
  currentUserId?: string,
  allFolders: Folder[] = []
): boolean {
  if (!folder) return false;
  if (role === 'ADMIN') return true;
  if (folder.myPermission === 'ADMIN') return true;
  if (!currentUserId) return false;
  const rootOwnerId = resolveTreeRootOwnerId(folder, allFolders);
  return Boolean(rootOwnerId && rootOwnerId === currentUserId);
}

/**
 * Indica si el usuario tiene permisos de escritura (`EDIT` o `ADMIN`) en una carpeta.
 * En la bóveda `shared`, solo `ADMIN` puede escribir/crear; `MANAGER` y `COLLABORATOR` son `READ`.
 */
export function canWriteFolder(folder: Folder | null | undefined, role?: Role): boolean {
  if (!folder) return false;
  if (role === 'ADMIN') return true;
  if (folder.isSystem) return false;
  return folder.myPermission === 'EDIT' || folder.myPermission === 'ADMIN';
}

/**
 * Indica si el usuario puede renombrar, editar privacidad o eliminar una carpeta.
 * La raíz `shared` (`isSystem: true`) nunca se renombra ni elimina.
 */
export function canDeleteOrEditFolder(
  folder: Folder | null | undefined,
  role?: Role,
  currentUserId?: string,
  allFolders: Folder[] = []
): boolean {
  if (!folder || folder.isSystem) return false;
  return isTreeOwnerOrAdmin(folder, role, currentUserId, allFolders);
}

/**
 * Indica si el usuario puede gestionar shares de una carpeta.
 * Bloqueado estrictamente en `shared` y en TODOS sus descendientes (`SYSTEM_FOLDER_UNSHAREABLE`).
 */
export function canManageFolderShares(
  folder: Folder | null | undefined,
  allFolders: Folder[],
  role?: Role,
  currentUserId?: string
): boolean {
  if (!folder) return false;
  if (isInSystemVaultTree(folder, allFolders)) return false;
  return isTreeOwnerOrAdmin(folder, role, currentUserId, allFolders);
}

/**
 * Indica si el usuario puede crear subcarpetas bajo `parentFolder` (o en raíz si es `null`).
 * Espejo 1:1 de `folder-hierarchy.helper.ts`:
 * - Solo carpetas `CONTAINER` aceptan subcarpetas (`INVALID_PARENT_TYPE` en `IMAGE`/`TABLE`/`PDF`).
 * - Profundidad máxima 3 (`depth >= 3` bloqueado).
 * - En raíz, solo `ADMIN` y `MANAGER`.
 */
export function canCreateChildFolder(
  parentFolder: Folder | null,
  currentDepth: number,
  role?: Role
): boolean {
  if (currentDepth >= MAX_FOLDER_DEPTH) return false;
  if (!parentFolder) {
    return role === 'ADMIN' || role === 'MANAGER';
  }
  if (parentFolder.type !== 'container') return false;
  return canWriteFolder(parentFolder, role);
}

/**
 * Devuelve los tipos de subcarpeta válidos al crear bajo `parentFolder` en `parentDepth`.
 * Nivel 3 (`parentDepth === 2`) nunca admite `container`.
 */
export function getAllowedChildFolderTypes(
  parentFolder: Folder | null,
  parentDepth: number
): FolderType[] {
  if (parentDepth >= MAX_FOLDER_DEPTH) return [];
  if (parentFolder && parentFolder.type !== 'container') return [];
  if (parentDepth === MAX_FOLDER_DEPTH - 1) {
    return ['image', 'table', 'pdf'];
  }
  return ['container', 'image', 'table', 'pdf'];
}

/** Calcula la profundidad (1..3) de una carpeta en el árbol plano. */
export function getFolderDepth(folderId: string | null | undefined, allFolders: Folder[]): number {
  if (!folderId) return 0;
  const byId = new Map(allFolders.map((f) => [f.id, f]));
  const visited = new Set<string>();
  let depth = 0;
  let currentId: string | null | undefined = folderId;

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const node = byId.get(currentId);
    if (!node) break;
    depth += 1;
    currentId = node.parentId;
  }
  return depth;
}

/** Calcula la altura del subárbol de `folderId` (1 si es hoja, 2 si tiene hijos, 3 si tiene nietos). */
export function getSubtreeHeight(folderId: string, allFolders: Folder[]): number {
  const children = allFolders.filter((f) => f.parentId === folderId);
  if (children.length === 0) return 1;
  return 1 + Math.max(...children.map((c) => getSubtreeHeight(c.id, allFolders)));
}

/** Recolecta el ID de la carpeta y todos sus descendientes para evitar ciclos al mover. */
export function collectSubtreeIds(folderId: string, allFolders: Folder[]): Set<string> {
  const ids = new Set<string>([folderId]);
  const queue = [folderId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const child of allFolders) {
      if (child.parentId === current && !ids.has(child.id)) {
        ids.add(child.id);
        queue.push(child.id);
      }
    }
  }
  return ids;
}

/**
 * Devuelve carpetas destino válidas para reubicar `folder` (`PATCH /api/v1/folders/:id`):
 * - Destino debe ser `container` y no pertenecer al subárbol de `folder`.
 * - No puede exceder `MAX_FOLDER_DEPTH` ni dejar un `container` en Nivel 3.
 * - El usuario debe ser dueño del árbol destino o `ADMIN` (`folder-access.policy.ts:150`).
 */
export function getValidMoveFolderParents(
  folder: Folder,
  allFolders: Folder[],
  role?: Role,
  currentUserId?: string
): Folder[] {
  const excluded = collectSubtreeIds(folder.id, allFolders);
  const subtreeHeight = getSubtreeHeight(folder.id, allFolders);

  return allFolders.filter((candidate) => {
    if (excluded.has(candidate.id)) return false;
    if (candidate.type !== 'container') return false;
    if (candidate.isSystem && role !== 'ADMIN') return false;
    if (!isTreeOwnerOrAdmin(candidate, role, currentUserId, allFolders)) return false;

    const targetDepth = getFolderDepth(candidate.id, allFolders);
    const resultingMaxDepth = targetDepth + subtreeHeight;
    if (resultingMaxDepth > MAX_FOLDER_DEPTH) return false;
    if (folder.type === 'container' && targetDepth + 1 >= MAX_FOLDER_DEPTH) return false;
    return true;
  });
}
