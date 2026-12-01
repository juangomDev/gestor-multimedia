import React, { useDeferredValue, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { Table2 } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTableDataQuery, useTablesQuery } from '../../queries/useMediaQueries';
import { tablesService } from '../../services/tablesService';
import { storageService } from '../../services/storageService';
import { buildPublicAssetUrl } from '../../utils/formatters';
import { useFolderWriteAccess } from '../explorer/useFolderWriteAccess';
import { DataGrid } from './DataGrid';
import { DataStudioHeader } from './DataStudioHeader';
import { filterAndSortRows, resolveFatherHierarchyConfig, type HierarchyCrumb } from './dataGridHelpers';
import { TableDynamicFilterBar } from './TableDynamicFilterBar';
import { DataStudioDialogs } from './DataStudioDialogs';
import { useOpenTableEntryDelete } from './useOpenTableEntryDelete';
import type { MetadataCard, TableDataQueryOptions } from '../../types/api';
import styles from './DataStudioPage.module.css';

interface DataStudioRouteState {
  folderId?: string;
  folderName?: string;
  tableId?: string;
  canEdit?: boolean;
}

/**
 * Vista Data Studio a pantalla completa (`/tables/:shortCode`), cargada de forma diferida
 * (`React.lazy`) para consultar, filtrar dinámicamente en servidor (`?search=`, `?select=`,
 * `?father=null`, `?col=v1,v2`), ordenar, documentar (`TableMetadataDialog`) y reemplazar en caliente.
 */
export const DataStudioPage: React.FC = () => {
  const { shortCode = '' } = useParams<{ shortCode: string }>();
  const location = useLocation();
  const routeState = (location.state as DataStudioRouteState | null) ?? null;

  const [trackedCode, setTrackedCode] = useState(shortCode);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [serverSearch, setServerSearch] = useState('');
  const deferredServerSearch = useDeferredValue(serverSearch);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [hierarchyTrail, setHierarchyTrail] = useState<HierarchyCrumb[]>([]);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [hotSwapOpen, setHotSwapOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);

  if (trackedCode !== shortCode) {
    setTrackedCode(shortCode);
    setPage(1);
    setSearchQuery('');
    setServerSearch('');
    setColumnFilters({});
    setSelectedColumns([]);
    setHierarchyTrail([]);
    setSortCol(null);
    setSortDir('asc');
    setMetadataOpen(false);
    setHotSwapOpen(false);
    setRenameOpen(false);
  }

  const filterOptions = useMemo<Omit<TableDataQueryOptions, 'page' | 'limit'>>(
    () => ({
      search: deferredServerSearch.trim() || undefined,
      select: selectedColumns.length > 0 ? selectedColumns : undefined,
      filters: Object.keys(columnFilters).length > 0 ? columnFilters : undefined,
    }),
    [deferredServerSearch, selectedColumns, columnFilters]
  );

  const dataQuery = useTableDataQuery(shortCode, page, limit, filterOptions);
  const needsCatalogLookup = Boolean(
    shortCode &&
      (!dataQuery.data?.metadataCard ||
        !routeState?.tableId ||
        !routeState?.folderId ||
        routeState?.canEdit === undefined)
  );
  const lookupQuery = useTablesQuery({ search: shortCode, limit: 20 }, needsCatalogLookup);
  const matchedCatalogItem = useMemo(
    () => lookupQuery.data?.items.find((t) => t.shortCode === shortCode),
    [lookupQuery.data, shortCode]
  );

  const resolvedTableId = routeState?.tableId || dataQuery.data?.id || matchedCatalogItem?.id || null;
  const resolvedFolderId = routeState?.folderId || matchedCatalogItem?.folderId || null;
  const backPath = resolvedFolderId ? `/folder/${resolvedFolderId}` : '/';
  const backLabel = routeState?.folderName || (resolvedFolderId ? 'Volver a carpeta' : 'Explorador');
  const canEdit = useFolderWriteAccess(resolvedFolderId, routeState?.canEdit);

  const tableName = dataQuery.data?.tableName || matchedCatalogItem?.tableName || `Tabla ${shortCode}`;
  const rawRows = useMemo(() => dataQuery.data?.data ?? [], [dataQuery.data?.data]);
  const gridColumns = useMemo(() => dataQuery.data?.columns ?? (rawRows[0] ? Object.keys(rawRows[0]) : []), [dataQuery.data?.columns, rawRows]);
  const allColumns = useMemo(() => {
    const base = matchedCatalogItem?.columns?.length ? matchedCatalogItem.columns : gridColumns;
    return Array.from(new Set([...base, ...gridColumns]));
  }, [matchedCatalogItem?.columns, gridColumns]);

  const metadataCard = (dataQuery.data?.metadataCard ?? matchedCatalogItem?.metadataCard ?? null) as MetadataCard | null;
  const entryDelete = useOpenTableEntryDelete({ shortCode, folderId: resolvedFolderId, metadataCard, allColumns });
  const hierarchyConfig = useMemo(() => resolveFatherHierarchyConfig(allColumns, metadataCard?.columnsMeta), [allColumns, metadataCard?.columnsMeta]);
  const visibleRows = useMemo(() => filterAndSortRows(rawRows, gridColumns, deferredSearch, sortCol, sortDir), [rawRows, gridColumns, deferredSearch, sortCol, sortDir]);

  const canonicalUrl = buildPublicAssetUrl(storageService.getApiBaseUrl(), 't', shortCode);
  const downloadUrl = tablesService.getDownloadUrl(shortCode);
  const liveRowsApiUrl = useMemo(
    () => tablesService.getTableQueryUrl(shortCode, { ...filterOptions, format: 'rows' }),
    [shortCode, filterOptions]
  );

  const handleSort = (col: string) => {
    setSortDir((prev) => (sortCol === col && prev === 'asc' ? 'desc' : 'asc'));
    setSortCol(col);
  };

  const handleDrillDownRow = (row: Record<string, unknown>) => {
    if (!hierarchyConfig) return;
    const rawId = row[hierarchyConfig.idColumn];
    if (rawId === null || rawId === undefined || String(rawId).trim() === '') return;
    const idValue = String(rawId).trim();
    const rawLabel = row[hierarchyConfig.labelColumn];
    const cleanLabel = rawLabel !== null && rawLabel !== undefined ? String(rawLabel).trim() : '';
    const label = cleanLabel && cleanLabel !== idValue ? `${cleanLabel} (#${idValue})` : `#${idValue}`;
    setHierarchyTrail((prev) => [...prev, { idValue, label }]);
    setColumnFilters((prev) => ({ ...prev, [hierarchyConfig.fatherColumn]: idValue }));
    setPage(1);
  };

  const handleNavigateHierarchyCrumb = (index: number) => {
    if (!hierarchyConfig) return;
    const nextValue = index < 0 ? 'null' : hierarchyTrail[index]?.idValue;
    if (!nextValue) return;
    setHierarchyTrail((prev) => (index < 0 ? [] : prev.slice(0, index + 1)));
    setColumnFilters((prev) => ({ ...prev, [hierarchyConfig.fatherColumn]: nextValue }));
    setPage(1);
  };

  const handleResetServerFilters = () => {
    setServerSearch('');
    setColumnFilters({});
    setSelectedColumns([]);
    setHierarchyTrail([]);
    setPage(1);
  };

  return (
    <div className={styles.page} data-testid="data-studio-page">
      <DataStudioHeader
        backPath={backPath}
        backLabel={backLabel}
        tableName={tableName}
        shortCode={shortCode}
        canonicalUrl={canonicalUrl}
        downloadUrl={downloadUrl}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        canEdit={canEdit}
        resolvedTableId={resolvedTableId}
        onOpenMetadata={() => setMetadataOpen(true)}
        onOpenHotSwap={() => setHotSwapOpen(true)}
        onOpenRename={() => setRenameOpen(true)}
        metadataCard={metadataCard}
      />

      <TableDynamicFilterBar
        allColumns={allColumns}
        columnsMeta={metadataCard?.columnsMeta}
        hierarchyConfig={hierarchyConfig}
        hierarchyTrail={hierarchyTrail}
        serverSearch={serverSearch}
        onServerSearchChange={(next) => { setServerSearch(next); setPage(1); }}
        columnFilters={columnFilters}
        onSetColumnFilter={(col, val) => {
          setColumnFilters((prev) => ({ ...prev, [col]: val }));
          if (hierarchyConfig && col === hierarchyConfig.fatherColumn && val === 'null') setHierarchyTrail([]);
          setPage(1);
        }}
        onRemoveColumnFilter={(col) => {
          setColumnFilters((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== col)));
          if (hierarchyConfig && col === hierarchyConfig.fatherColumn) setHierarchyTrail([]);
          setPage(1);
        }}
        selectedColumns={selectedColumns}
        onToggleSelectColumn={(col) => {
          setSelectedColumns((prev) => (prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]));
          setPage(1);
        }}
        onClearSelectColumns={() => { setSelectedColumns([]); setPage(1); }}
        onShowHierarchyRoots={() => handleNavigateHierarchyCrumb(-1)}
        onNavigateHierarchyCrumb={handleNavigateHierarchyCrumb}
        onResetAllFilters={handleResetServerFilters}
        liveRowsApiUrl={liveRowsApiUrl}
      />

      {dataQuery.isLoading ? (
        <Skeleton variant="card" height={300} />
      ) : dataQuery.isError ? (
        <EmptyState icon={<Table2 size={22} />} title="No se pudo cargar el dataset" description={`Verifica que el código t/${shortCode} exista y sea accesible en el servidor.`} />
      ) : (
        <DataGrid
          columns={gridColumns}
          rows={visibleRows}
          rawRows={rawRows}
          headers={dataQuery.data?.headers}
          merges={dataQuery.data?.merges}
          cellStyles={dataQuery.data?.cellStyles}
          columnsMeta={metadataCard?.columnsMeta}
          meta={dataQuery.data?.meta ?? { page, limit, total: rawRows.length, totalPages: 1, hasNext: false }}
          isFetching={dataQuery.isFetching}
          searchQuery={deferredSearch}
          sortCol={sortCol}
          sortDir={sortDir}
          onSort={handleSort}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => { setLimit(nextLimit); setPage(1); }}
          canDrillDownChildren={Boolean(hierarchyConfig)}
          onDrillDownRow={handleDrillDownRow}
          canDeleteRow={entryDelete.canDeleteEntries ? entryDelete.canDeleteRow : undefined}
          onDeleteRow={entryDelete.canDeleteEntries ? entryDelete.openDeleteForRow : undefined}
        />
      )}

      <DataStudioDialogs
        resolvedTableId={resolvedTableId}
        shortCode={shortCode}
        tableName={tableName}
        allColumns={allColumns}
        metadataCard={metadataCard}
        metadataOpen={metadataOpen}
        onMetadataOpenChange={setMetadataOpen}
        hotSwapOpen={hotSwapOpen}
        onHotSwapOpenChange={setHotSwapOpen}
        renameOpen={renameOpen}
        onRenameOpenChange={setRenameOpen}
        targetEntry={entryDelete.targetEntry}
        isMasterDetailTable={entryDelete.isMasterDetailTable}
        onClearTargetEntry={entryDelete.clearTarget}
      />
    </div>
  );
};

export default DataStudioPage;
