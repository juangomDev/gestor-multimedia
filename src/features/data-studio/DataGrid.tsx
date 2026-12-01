import React, { useMemo } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Combine, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  classifySemanticStatus,
  groupHeaderRow,
  resolveCellInlineStyle,
} from './dataGridHelpers';
import type { TableCellStyle, TablePaginationMeta } from '../../types/api';
import styles from './DataGrid.module.css';

/**
 * Propiedades de la grilla editorial densa de Data Studio (`DataGrid`).
 */
export interface DataGridProps {
  /** Columnas canónicas del dataset. */
  columns: string[];
  /** Filas visibles (ya filtradas y ordenadas). */
  rows: Record<string, unknown>[];
  /** Filas originales sin filtrar de la página activa para preservar índices de `cellStyles`. */
  rawRows?: Record<string, unknown>[];
  /** Cabeceras multinivel opcionales provistas por el backend (`string[][]`). */
  headers?: string[][];
  /** Rangos de celdas combinadas detectados en hojas Excel (ej. `B1:C1`). */
  merges?: string[];
  /** Estilos por celda devueltos por el backend (`bold`, `italic`, `align`, `bg`, `color`). */
  cellStyles?: Record<string, Record<string, TableCellStyle> | TableCellStyle>;
  /** Glosario opcional de descripciones por columna (`metadataCard.columnsMeta`). */
  columnsMeta?: Record<string, string>;
  /** Metadatos de paginación server-side. */
  meta: TablePaginationMeta;
  /** Indica si hay una recarga en curso entre páginas. */
  isFetching?: boolean;
  /** Término activo de búsqueda local. */
  searchQuery: string;
  /** Columna ordenada actualmente. */
  sortCol: string | null;
  /** Dirección de ordenamiento. */
  sortDir: 'asc' | 'desc';
  /** Alterna el ordenamiento sobre una columna. */
  onSort: (column: string) => void;
  /** Cambia la página solicitada al servidor. */
  onPageChange: (nextPage: number) => void;
  /** Cambia el tamaño de página server-side. */
  onLimitChange: (nextLimit: number) => void;
  /** Habilita la acción por fila para filtrar hijos (`?father=<id>`) en tablas jerárquicas. */
  canDrillDownChildren?: boolean;
  /** Callback al pulsar "Ver hijos" sobre una fila padre. */
  onDrillDownRow?: (row: Record<string, unknown>) => void;
  /** Evalúa por fila si es elegible para eliminación (exclusivo de tablas abiertas de formularios). */
  canDeleteRow?: (row: Record<string, unknown>) => boolean;
  /** Callback al pulsar eliminar sobre una fila vinculada a una entrada de formulario. */
  onDeleteRow?: (row: Record<string, unknown>) => void;
}

const PAGE_SIZE_OPTIONS = [25, 50, 100, 200];

/**
 * Grilla tabular densa "Archivo Editorial" con números tabulares (`tabular-nums`),
 * soporte de `headers` multinivel, `merges`, `cellStyles`, `content-visibility: auto`
 * en filas y paginación server-side fluida.
 */
export const DataGrid: React.FC<DataGridProps> = React.memo(({
  columns,
  rows,
  rawRows,
  headers,
  merges,
  cellStyles,
  columnsMeta,
  meta,
  isFetching = false,
  searchQuery,
  sortCol,
  sortDir,
  onSort,
  onPageChange,
  onLimitChange,
  canDrillDownChildren = false,
  onDrillDownRow,
  canDeleteRow,
  onDeleteRow,
}) => {
  const showDrillDown = Boolean(canDrillDownChildren && onDrillDownRow);
  const showDelete = Boolean(canDeleteRow && onDeleteRow);
  const showActionCol = showDrillDown || showDelete;
  const extraHeaderRows =
    headers && headers.length > 1 ? headers.slice(0, headers.length - 1) : [];
  const startRowNumber = (meta.page - 1) * meta.limit + 1;
  const originalIndexMap = useMemo(
    () => (rawRows ? new Map(rawRows.map((row, idx) => [row, idx])) : null),
    [rawRows]
  );

  return (
    <div className={styles.wrapper} data-testid="data-studio-grid">
      {merges && merges.length > 0 ? (
        <div className={styles.mergesBanner} data-testid="merges-indicator">
          <Combine size={13} className={styles.mergesIcon} aria-hidden="true" />
          <span>
            Celdas combinadas ({merges.length}):{' '}
            <span className={styles.mergesCodes}>{merges.slice(0, 8).join(', ')}</span>
          </span>
        </div>
      ) : null}

      <div className={styles.scrollArea}>
        {rows.length === 0 ? (
          <div className={styles.emptyCell}>
            {searchQuery
              ? `No se encontraron filas en esta página para "${searchQuery}".`
              : 'El dataset no contiene filas visibles en esta página.'}
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              {extraHeaderRows.map((headerRow, hIdx) => {
                const grouped = groupHeaderRow(headerRow, columns.length);
                return (
                  <tr key={`mh-${hIdx}`} data-testid={`multi-header-row-${hIdx}`}>
                    <th className={styles.thIndex} aria-hidden="true" />
                    {grouped.map((grp, gIdx) => (
                      <th
                        key={`${hIdx}-${gIdx}`}
                        colSpan={grp.span}
                        className={`${styles.thGroup} ${
                          grp.span > 1 ? styles.thGroupCentered : ''
                        }`}
                      >
                        {grp.label}
                      </th>
                    ))}
                    {showActionCol ? (
                      <th className={styles.thAction} aria-hidden="true" />
                    ) : null}
                  </tr>
                );
              })}

              <tr>
                <th className={styles.thIndex}>#</th>
                {columns.map((col) => {
                  const isSorted = sortCol === col;
                  const rawDesc = (columnsMeta as Record<string, unknown> | undefined)?.[col];
                  const description =
                    typeof rawDesc === 'string'
                      ? rawDesc
                      : rawDesc && typeof rawDesc === 'object'
                      ? ((rawDesc as { label?: string; description?: string }).label ??
                        (rawDesc as { label?: string; description?: string }).description ??
                        '')
                      : '';
                  return (
                    <th key={col} className={styles.thCol} title={description || col}>
                      <button
                        type="button"
                        className={`${styles.sortBtn} ${isSorted ? styles.sortActive : ''}`}
                        onClick={() => onSort(col)}
                      >
                        <span>{col}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp size={12} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={12} aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown size={12} aria-hidden="true" />
                        )}
                      </button>
                    </th>
                  );
                })}
                {showActionCol ? (
                  <th className={styles.thAction}>{showDelete ? 'Acciones' : 'Jerarquía'}</th>
                ) : null}
              </tr>
            </thead>

            <tbody>
              {rows.map((row, rowIdx) => {
                const originalIdx = originalIndexMap?.get(row) ?? rowIdx;
                return (
                  <tr key={`row-${startRowNumber + originalIdx}`} className={styles.bodyRow}>
                    <td className={styles.tdIndex}>{startRowNumber + originalIdx}</td>
                    {columns.map((col, colIdx) => {
                      const value = row[col];
                      const cellStyle = resolveCellInlineStyle(cellStyles, originalIdx, col, colIdx);
                      const tone = classifySemanticStatus(value);
                      return (
                        <td
                          key={`${originalIdx}-${col}`}
                          className={styles.td}
                          style={cellStyle}
                          title={value !== null && value !== undefined ? String(value) : undefined}
                        >
                          {value === null || value === undefined || value === '' ? (
                            <span className={styles.nullValue}>—</span>
                          ) : tone ? (
                            <Badge tone={tone} mono>
                              {String(value)}
                            </Badge>
                          ) : (
                            String(value)
                          )}
                        </td>
                      );
                    })}
                    {showActionCol ? (
                      <td className={styles.tdAction}>
                        <div className={styles.actionCell}>
                          {showDrillDown && onDrillDownRow ? (
                            <button
                              type="button"
                              className={styles.drillDownBtn}
                              onClick={() => onDrillDownRow(row)}
                              data-testid={`drilldown-row-${rowIdx}`}
                            >
                              Ver hijos →
                            </button>
                          ) : null}
                          {showDelete && onDeleteRow && canDeleteRow?.(row) ? (
                            <button
                              type="button"
                              className={styles.deleteRowBtn}
                              onClick={() => onDeleteRow(row)}
                              aria-label={`Eliminar entrada de fila ${startRowNumber + originalIdx}`}
                              title="Eliminar entrada y filas sincronizadas"
                              data-testid={`delete-table-row-${rowIdx}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <footer className={styles.footer} data-testid="data-grid-pagination">
        <span className={styles.paginationInfo}>
          {meta.total} {meta.total === 1 ? 'fila' : 'filas'} · Página {meta.page} de{' '}
          {Math.max(1, meta.totalPages)}
          {isFetching ? ' · Actualizando...' : ''}
        </span>

        <div className={styles.paginationControls}>
          <select
            aria-label="Filas por página"
            className={styles.limitSelect}
            value={meta.limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / pág.
              </option>
            ))}
          </select>

          <Button
            variant="secondary"
            size="sm"
            icon={<ChevronLeft size={14} />}
            disabled={meta.page <= 1 || isFetching}
            onClick={() => onPageChange(meta.page - 1)}
          >
            Anterior
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconRight={<ChevronRight size={14} />}
            disabled={!meta.hasNext && meta.page >= meta.totalPages || isFetching}
            onClick={() => onPageChange(meta.page + 1)}
          >
            Siguiente
          </Button>
        </div>
      </footer>
    </div>
  );
});
