import React, { useContext } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { FileText, Table2 } from 'lucide-react';
import { usePdfsQuery } from '../../queries/useMediaQueries';
import { useAuth } from '../../context/useAuth';
import { ShellContext } from '../shell/shellContextDef';
import { getSourceDisplayName, isPdfSource } from './chatHelpers';
import type { PaginatedPdfsResult } from '../../services/pdfsService';
import type { ChatSource } from '../../types/chat';
import styles from './ChatSourcesList.module.css';

function isExplicitTableName(source: ChatSource): boolean {
  const name = (source.tableName || source.title || '').trim();
  return /\.(csv|xlsx?|json)$/i.test(name);
}

/**
 * Propiedades del listado de citas clicables de Data Chat (`ChatSourcesList`).
 */
export interface ChatSourcesListProps {
  /** Fuentes tabulares o PDF citadas en una respuesta analítica. */
  sources: ChatSource[];
  /** Callback opcional ejecutado antes de abrir la cita (ej. cerrar el drawer público). */
  onSourceOpened?: () => void;
}

/**
 * Lista de citas documentales clicables:
 * - Tablas: navegan a `/tables/:shortCode` (Data Studio).
 * - PDFs: abren `PdfViewerDialog` directamente en la página exacta `pages[0]`.
 */
export const ChatSourcesList: React.FC<ChatSourcesListProps> = ({
  sources,
  onSourceOpened,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const shell = useContext(ShellContext);
  const { isAuthenticated } = useAuth();

  const cachedPdfLists = queryClient
    .getQueriesData<PaginatedPdfsResult>({
      queryKey: ['pdfs', 'list'],
    })
    .filter(([, data]) => Boolean(data && Array.isArray(data.items)));
  const hasAmbiguousSource = Boolean(
    sources?.some((s) => !isPdfSource(s) && !isExplicitTableName(s))
  );
  const fallbackPdfsQuery = usePdfsQuery(
    { page: 1, limit: 50 },
    hasAmbiguousSource && cachedPdfLists.length === 0 && isAuthenticated
  );

  if (!sources || sources.length === 0) return null;

  const knownPdfShortCodes = new Set<string>();
  for (const [, data] of cachedPdfLists) {
    if (data && Array.isArray(data.items)) {
      for (const item of data.items) {
        if (item.shortCode) knownPdfShortCodes.add(item.shortCode);
      }
    }
  }
  for (const item of fallbackPdfsQuery.data?.items ?? []) {
    if (item.shortCode) knownPdfShortCodes.add(item.shortCode);
  }

  const targetPageFromSource = (source: ChatSource): number | undefined =>
    source.pageNumber ?? (Array.isArray(source.pages) && source.pages.length > 0 ? source.pages[0] : undefined);

  const handleOpenSource = (source: ChatSource) => {
    const pdf = isPdfSource(source, knownPdfShortCodes);
    onSourceOpened?.();

    if (pdf) {
      const targetPage = targetPageFromSource(source);
      shell?.openShortCodePreview({
        type: 'pdf',
        shortCode: source.shortCode,
        page: targetPage,
      });
      return;
    }

    navigate(`/tables/${encodeURIComponent(source.shortCode)}`);
  };

  return (
    <div className={styles.wrap} data-testid="chat-sources-list">
      <span className={styles.heading}>Fuentes citadas ({sources.length})</span>
      <div className={styles.list}>
        {sources.map((source, idx) => {
          const pdf = isPdfSource(source, knownPdfShortCodes);
          const name = getSourceDisplayName(source);
          const prefix = pdf ? 'p' : 't';
          const pageList =
            Array.isArray(source.pages) && source.pages.length > 0
              ? source.pages
              : source.pageNumber !== undefined
              ? [source.pageNumber]
              : [];
          const pagesLabel =
            pdf && pageList.length > 0
              ? pageList.length === 1
                ? `pág. ${pageList[0]}`
                : `págs. ${pageList.join(', ')}`
              : null;

          return (
            <button
              key={`${source.shortCode}-${idx}`}
              type="button"
              className={styles.sourceChip}
              onClick={() => handleOpenSource(source)}
              data-testid={`chat-source-${source.shortCode}`}
            >
              <span
                className={`${styles.dot} ${pdf ? styles.dotPdf : styles.dotTable}`}
                aria-hidden="true"
              />
              {pdf ? (
                <FileText size={13} aria-hidden="true" />
              ) : (
                <Table2 size={13} aria-hidden="true" />
              )}
              <span className={styles.name} title={name}>
                {name}
              </span>
              <span className={styles.code}>
                {prefix}/{source.shortCode}
              </span>
              {pagesLabel ? <span className={styles.pages}>{pagesLabel}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};
