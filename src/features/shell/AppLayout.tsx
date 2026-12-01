import React, { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useMatch, useParams } from 'react-router';
import { useFolderTreeQuery } from '../../queries/useFoldersQueries';
import { flattenFolderTree } from '../../services/foldersService';
import { useToast } from '../../context/useToast';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { ChangePasswordDialog } from '../auth/ChangePasswordDialog';
import { useLiveNotifications } from '../notifications/useLiveNotifications';
import { ShellContext, type ShortCodePreviewRequest } from './shellContextDef';
import { Sidebar } from './Sidebar';
import { MobileDrawer } from './MobileDrawer';
import { CommandPalette } from './CommandPalette';
import { RouteSkeleton } from './RouteSkeleton';
import styles from './AppLayout.module.css';

const LazyImageInspectorDialog = lazy(
  () => import('../images/ImageInspectorDialog')
);
const LazyPdfViewerDialog = lazy(() => import('../pdfs/PdfViewerDialog'));

/**
 * Shell principal autenticado v2 ("Archivo Editorial"):
 * - Barra lateral fundida de 228px (`Sidebar`) + drawer accesible móvil (`< 900px`)
 * - Proveedor `ShellContext` conectado al árbol de carpetas para subida contextual estricta
 * - Paleta rápida `⌘K` (`CommandPalette`), cambio de contraseña y visores `React.lazy`
 */
export const AppLayout: React.FC = () => {
  const { folderId } = useParams<{ folderId?: string }>();
  const location = useLocation();
  const { showToast } = useToast();
  const folderTreeQuery = useFolderTreeQuery();
  useLiveNotifications();

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<ShortCodePreviewRequest | null>(null);
  const uploadHandlerRef = useRef<(() => void) | null>(null);

  const allFolders = useMemo(
    () => flattenFolderTree(folderTreeQuery.data ?? []),
    [folderTreeQuery.data]
  );

  const folderRouteMatch = useMatch('/folder/:folderId');
  const isExplorerFolderRoute = Boolean(folderId && folderRouteMatch);

  const activeFolder = useMemo(() => {
    if (!folderId || !isExplorerFolderRoute) return null;
    return allFolders.find((f) => f.id === folderId) ?? null;
  }, [allFolders, folderId, isExplorerFolderRoute]);

  const registerUploadHandler = useCallback((handler: () => void) => {
    uploadHandlerRef.current = handler;
    return () => {
      if (uploadHandlerRef.current === handler) {
        uploadHandlerRef.current = null;
      }
    };
  }, []);

  const triggerContextualUpload = useCallback(() => {
    if (uploadHandlerRef.current) {
      uploadHandlerRef.current();
      return;
    }
    showToast('Entra a una carpeta de Imágenes, Tablas o PDF para subir archivos.', 'info');
  }, [showToast]);

  const shellValue = useMemo(
    () => ({
      activeFolder,
      allFolders,
      isCommandPaletteOpen,
      openCommandPalette: () => setIsCommandPaletteOpen(true),
      closeCommandPalette: () => setIsCommandPaletteOpen(false),
      openChangePassword: () => setIsChangePasswordOpen(true),
      triggerContextualUpload,
      registerUploadHandler,
      openShortCodePreview: (preview: ShortCodePreviewRequest) => setActivePreview(preview),
      closeShortCodePreview: () => setActivePreview(null),
      activePreview,
    }),
    [
      activeFolder,
      allFolders,
      isCommandPaletteOpen,
      triggerContextualUpload,
      registerUploadHandler,
      activePreview,
    ]
  );

  return (
    <ShellContext.Provider value={shellValue}>
      <div className={styles.layout} data-testid="app-shell">
        <div className={styles.desktopSidebar}>
          <Sidebar />
        </div>

        <div className={styles.contentColumn}>
          <MobileDrawer />
          <main className={styles.main} id="main-content">
            <ErrorBoundary resetKey={location.pathname}>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>

        <CommandPalette />
        <ChangePasswordDialog
          open={isChangePasswordOpen}
          onOpenChange={setIsChangePasswordOpen}
        />

        {activePreview?.type === 'image' ? (
          <Suspense fallback={<RouteSkeleton label="Cargando visor de imagen..." />}>
            <LazyImageInspectorDialog
              open={true}
              onOpenChange={(open) => {
                if (!open) setActivePreview(null);
              }}
              shortCode={activePreview.shortCode}
              image={activePreview.image}
              canEdit={activePreview.canEdit}
            />
          </Suspense>
        ) : null}

        {activePreview?.type === 'pdf' ? (
          <Suspense fallback={<RouteSkeleton label="Cargando visor PDF..." />}>
            <LazyPdfViewerDialog
              open={true}
              onOpenChange={(open) => {
                if (!open) setActivePreview(null);
              }}
              shortCode={activePreview.shortCode}
              initialPage={activePreview.page}
              pdf={activePreview.pdf}
              canEdit={activePreview.canEdit}
            />
          </Suspense>
        ) : null}
      </div>
    </ShellContext.Provider>
  );
};
