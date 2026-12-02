import { describe, it, expect } from 'vitest';
import {
  canWriteFolder,
  canCreateChildFolder,
  getAllowedChildFolderTypes,
  canManageFolderShares,
  canDeleteOrEditFolder,
  getValidMoveFolderParents,
  isInSystemVaultTree,
} from './folderAccessPolicy';
import {
  canDeleteFormOrEntry,
  canDispatchFormWebhook,
  canResolveFormEntries,
} from './formAccessPolicy';
import type { FolderItem as Folder } from '../../types/media';

const makeFolder = (overrides: Partial<Folder>): Folder => ({
  id: 'f-1',
  name: 'Carpeta',
  type: 'container',
  parentId: null,
  isPrivate: true,
  isSystem: false,
  myPermission: 'ADMIN',
  userId: 'mgr-1',
  createdAt: '2026-11-30T00:00:00Z',
  ...overrides,
});

describe('core/policies (Espejo 1:1 de FolderAccessPolicy del backend v2)', () => {
  it('solo permite crear o mover subcarpetas dentro de carpetas CONTAINER (nunca IMAGE/TABLE/PDF)', () => {
    const imgFolder = makeFolder({ id: 'f-img', type: 'image', myPermission: 'ADMIN' });
    const tblFolder = makeFolder({ id: 'f-tbl', type: 'table', myPermission: 'ADMIN' });
    const pdfFolder = makeFolder({ id: 'f-pdf', type: 'pdf', myPermission: 'ADMIN' });
    const ctrFolder = makeFolder({ id: 'f-ctr', type: 'container', myPermission: 'ADMIN' });

    expect(canCreateChildFolder(imgFolder, 1, 'ADMIN')).toBe(false);
    expect(canCreateChildFolder(tblFolder, 1, 'ADMIN')).toBe(false);
    expect(canCreateChildFolder(pdfFolder, 1, 'ADMIN')).toBe(false);
    expect(canCreateChildFolder(ctrFolder, 1, 'ADMIN')).toBe(true);
    expect(canCreateChildFolder(ctrFolder, 3, 'ADMIN')).toBe(false);

    // Nivel 2 dentro de CONTAINER crea Nivel 3: no admite CONTAINER
    expect(getAllowedChildFolderTypes(ctrFolder, 2)).toEqual(['image', 'table', 'pdf']);
    expect(getAllowedChildFolderTypes(ctrFolder, 1)).toEqual(['container', 'image', 'table', 'pdf']);
    expect(getAllowedChildFolderTypes(imgFolder, 1)).toEqual([]);
  });

  it('bóveda shared: ADMIN puede escribir/crear dentro, MANAGER/COLLABORATOR solo READ, y NINGÚN descendiente es compartible', () => {
    const sharedRoot = makeFolder({
      id: 'f-shared',
      name: 'shared',
      type: 'container',
      isSystem: true,
      isPrivate: false,
      myPermission: 'READ',
    });
    const sharedChild = makeFolder({
      id: 'f-shared-child',
      name: 'Manuales',
      type: 'pdf',
      parentId: 'f-shared',
      isSystem: false,
      isPrivate: false,
      myPermission: 'READ',
    });
    const tree = [sharedRoot, sharedChild];

    expect(isInSystemVaultTree(sharedRoot, tree)).toBe(true);
    expect(isInSystemVaultTree(sharedChild, tree)).toBe(true);

    expect(canWriteFolder(sharedRoot, 'ADMIN')).toBe(true);
    expect(canCreateChildFolder(sharedRoot, 1, 'ADMIN')).toBe(true);
    expect(canWriteFolder(sharedRoot, 'MANAGER')).toBe(false);
    expect(canWriteFolder(sharedChild, 'ADMIN')).toBe(true);
    expect(canWriteFolder(sharedChild, 'COLLABORATOR')).toBe(false);

    // Ni shared ni sus hijos admiten shares individuales
    expect(canManageFolderShares(sharedRoot, tree, 'ADMIN', 'adm-1')).toBe(false);
    expect(canManageFolderShares(sharedChild, tree, 'ADMIN', 'adm-1')).toBe(false);
  });

  it('no aplica protección obsoleta por nombre "General" (solo isSystem protege la bóveda shared)', () => {
    const general = makeFolder({
      id: 'f-gen',
      name: 'General',
      type: 'image',
      isSystem: false,
      myPermission: 'ADMIN',
      userId: 'mgr-1',
    });
    expect(canDeleteOrEditFolder(general, 'MANAGER', 'mgr-1')).toBe(true);
  });

  it('mover carpeta exige CONTAINER y ser dueño del destino (MANAGER no puede mover a carpeta compartida ajena)', () => {
    const ownRoot = makeFolder({ id: 'own-1', type: 'container', userId: 'mgr-1', myPermission: 'ADMIN' });
    const sharedFromOther = makeFolder({
      id: 'other-1',
      type: 'container',
      userId: 'mgr-2',
      myPermission: 'EDIT',
      isShared: true,
    });
    const imgOwn = makeFolder({ id: 'img-1', type: 'image', userId: 'mgr-1', myPermission: 'ADMIN' });
    const moving = makeFolder({ id: 'mov-1', type: 'pdf', userId: 'mgr-1', myPermission: 'ADMIN' });

    const valid = getValidMoveFolderParents(moving, [ownRoot, sharedFromOther, imgOwn, moving], 'MANAGER', 'mgr-1');
    expect(valid.map((f) => f.id)).toEqual(['own-1']);
  });

  it('formularios: DELETE exige dueño/ADMIN y /dispatch exige EDIT', () => {
    const folderAdmin = makeFolder({ id: 'f-t', type: 'table', userId: 'mgr-1', myPermission: 'ADMIN' });
    const folderEditCollab = makeFolder({ id: 'f-t', type: 'table', userId: 'mgr-1', myPermission: 'EDIT' });
    const folderRead = makeFolder({ id: 'f-t', type: 'table', userId: 'mgr-1', myPermission: 'READ' });

    expect(canDeleteFormOrEntry(folderAdmin, 'MANAGER', 'mgr-1')).toBe(true);
    expect(canDeleteFormOrEntry(folderEditCollab, 'COLLABORATOR', 'col-1')).toBe(false);
    expect(canDeleteFormOrEntry(folderRead, 'ADMIN', 'adm-1')).toBe(true);

    expect(canDispatchFormWebhook(folderEditCollab, 'COLLABORATOR')).toBe(true);
    expect(canDispatchFormWebhook(folderRead, 'COLLABORATOR')).toBe(false);
    expect(canDispatchFormWebhook(folderRead, 'ADMIN')).toBe(true);
  });

  it('permiso RESOLVE permite dictaminar formularios sin habilitar escritura de archivos ni webhooks', () => {
    const folderResolve = makeFolder({ id: 'f-res', type: 'table', userId: 'mgr-1', myPermission: 'RESOLVE' });
    const folderRead = makeFolder({ id: 'f-read', type: 'table', userId: 'mgr-1', myPermission: 'READ' });

    expect(canResolveFormEntries(folderResolve, 'COLLABORATOR')).toBe(true);
    expect(canWriteFolder(folderResolve, 'COLLABORATOR')).toBe(false);
    expect(canDispatchFormWebhook(folderResolve, 'COLLABORATOR')).toBe(false);
    expect(canDeleteFormOrEntry(folderResolve, 'COLLABORATOR', 'col-1')).toBe(false);
    expect(canResolveFormEntries(folderRead, 'COLLABORATOR')).toBe(false);
  });
});
