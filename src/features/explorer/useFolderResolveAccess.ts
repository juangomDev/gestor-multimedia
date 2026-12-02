import { useContext, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/useAuth';
import { canResolveFormEntries } from '../../core/policies/formAccessPolicy';
import { queryKeys } from '../../queries/queryKeys';
import { useFolderTreeQuery } from '../../queries/useFoldersQueries';
import { flattenFolderTree } from '../../services/foldersService';
import { ShellContext } from '../shell/shellContextDef';
import type { FolderItem } from '../../types/media';

/**
 * Evalúa si el usuario actual puede dictaminar formularios (`RESOLVE`, `EDIT` o `ADMIN`)
 * en una carpeta sin otorgarle permisos de escritura sobre archivos o tablas.
 */
export function useFolderResolveAccess(folderId: string | null | undefined): boolean {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const shell = useContext(ShellContext);

  const shellFolders = shell?.allFolders;
  const cachedTree = queryClient.getQueryData<FolderItem[]>(queryKeys.folders.tree());
  const needTreeFetch = Boolean(
    folderId && user?.role !== 'ADMIN' && !shellFolders?.length && !cachedTree
  );
  const folderTreeQuery = useFolderTreeQuery(needTreeFetch);

  const targetFolder = useMemo(() => {
    if (!folderId) return null;
    const flat = shellFolders?.length
      ? shellFolders
      : flattenFolderTree(folderTreeQuery.data ?? cachedTree ?? []);
    return flat.find((f) => f.id === folderId) ?? null;
  }, [folderId, shellFolders, folderTreeQuery.data, cachedTree]);

  if (targetFolder) return canResolveFormEntries(targetFolder, user?.role);
  return user?.role === 'ADMIN' || (user?.role === 'MANAGER' && !folderId);
}
