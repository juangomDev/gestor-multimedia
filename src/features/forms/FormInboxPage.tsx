import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ClipboardCheck, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import {
  useDispatchFormEntryMutation,
  useFormDetailQuery,
  useFormEntriesQuery,
} from '../../queries/useFormsQueries';
import { formsService } from '../../services/formsService';
import { useFolderWriteAccess } from '../explorer/useFolderWriteAccess';
import { useFolderResolveAccess } from '../explorer/useFolderResolveAccess';
import { useFolderOwnerAccess } from '../explorer/useFolderOwnerAccess';
import { FormInboxHeader } from './FormInboxHeader';
import { FormInboxStatsStrip } from './FormInboxStatsStrip';
import { FormInboxDialogs } from './FormInboxDialogs';
import { FormEntriesTable } from './FormEntriesTable';
import { countEntryStatuses, triggerBlobDownload } from './formHelpers';
import type { FormEntry, FormEntryStatus } from '../../types/forms';
import styles from './FormInboxPage.module.css';

type StatusFilter = FormEntryStatus | 'ALL';

const STATUS_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'NEW', label: 'Pendientes (NEW)' },
  { value: 'VALID', label: 'Válidas (VALID)' },
  { value: 'INVALID', label: 'Inválidas (INVALID)' },
];

/**
 * Bandeja mensual, gestión (`PATCH`/`DELETE /forms/:id`) y resolución **Write-Once**
 * de Formularios Dinámicos (`/folder/:folderId/forms/:formId`), cargada con `React.lazy`.
 */
export const FormInboxPage: React.FC = () => {
  const { folderId, formId = '' } = useParams<{ folderId: string; formId: string }>();
  const navigate = useNavigate();
  const { isAdmin, isManager } = useAuth();
  const { showToast } = useToast();

  const [trackedFormId, setTrackedFormId] = useState(formId);
  const [month, setMonth] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState<number>(1);
  const [embedOpen, setEmbedOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activeEntry, setActiveEntry] = useState<FormEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<FormEntry | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'xlsx' | 'csv' | null>(null);

  if (trackedFormId !== formId) {
    setTrackedFormId(formId);
    setMonth('');
    setStatusFilter('ALL');
    setPage(1);
    setEmbedOpen(false);
    setEditOpen(false);
    setDeleteOpen(false);
    setActiveEntry(null);
    setEntryToDelete(null);
  }

  const formQuery = useFormDetailQuery(formId);
  const form = formQuery.data;
  const resolvedFormId = form?.id || formId;

  const entriesQuery = useFormEntriesQuery(resolvedFormId, {
    month: month || undefined,
    status: statusFilter,
    page,
    limit: 50,
  });
  const needsSummaryFetch = statusFilter !== 'ALL' || page > 1;
  const summaryQuery = useFormEntriesQuery(
    resolvedFormId,
    { month: month || undefined, status: 'ALL', page: 1, limit: 200 },
    needsSummaryFetch
  );
  const dispatchMutation = useDispatchFormEntryMutation(resolvedFormId);
  const targetFolderId = folderId || form?.folderId || null;
  const canManage = useFolderWriteAccess(targetFolderId);
  const canResolve = useFolderResolveAccess(targetFolderId);
  const canDeleteEntry = useFolderOwnerAccess(targetFolderId);

  const entries = useMemo(() => entriesQuery.data?.entries ?? [], [entriesQuery.data?.entries]);
  const breakdown = useMemo(
    () => countEntryStatuses(needsSummaryFetch ? (summaryQuery.data?.entries ?? entries) : entries),
    [needsSummaryFetch, summaryQuery.data?.entries, entries]
  );

  const handleExport = async (format: 'xlsx' | 'csv') => {
    if (!resolvedFormId) return;
    setExportingFormat(format);
    try {
      const result = await formsService.downloadExport(resolvedFormId, format, {
        month: month || undefined,
        status: statusFilter,
      });
      triggerBlobDownload(result.blob, result.filename);
      showToast(`Exportación ${format.toUpperCase()} descargada.`, 'success');
    } catch (err: unknown) {
      const detail = (err as { detail?: string })?.detail;
      showToast(detail || `No se pudo exportar el archivo .${format}.`, 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleQuickDispatch = async (entryId: string) => {
    try {
      const result = await dispatchMutation.mutateAsync(entryId);
      if (!result.dispatched) {
        showToast(
          result.error ||
            `El destino webhook rechazó la entrega${result.statusCode ? ` (HTTP ${result.statusCode})` : ''}.`,
          'error'
        );
        return;
      }
      setActiveEntry((prev) =>
        prev && prev.id === entryId ? { ...prev, dispatchedAt: result.dispatchedAt } : prev
      );
      const target = result.targetUrl || form?.externalTargetUrl || 'el destino configurado';
      showToast(`Webhook enviado hacia ${target}.`, 'success');
    } catch (err: unknown) {
      const detail = (err as { detail?: string })?.detail;
      showToast(detail || 'No se pudo enviar el webhook.', 'error');
    }
  };

  const backHref = folderId
    ? `/folder/${folderId}`
    : form?.folderId
    ? `/folder/${form.folderId}`
    : '/';

  const reportHref =
    (isAdmin || isManager) && resolvedFormId
      ? month
        ? `/reports/${resolvedFormId}?periodType=month&period=${encodeURIComponent(month)}`
        : `/reports/${resolvedFormId}`
      : null;

  return (
    <div className={styles.page} data-testid="form-inbox-page">
      <FormInboxHeader
        backHref={backHref}
        formId={resolvedFormId}
        form={form}
        canManage={canManage}
        canDelete={canDeleteEntry}
        reportHref={reportHref}
        exportingFormat={exportingFormat}
        onOpenEmbed={() => setEmbedOpen(true)}
        onExport={(format) => void handleExport(format)}
        onOpenEdit={() => setEditOpen(true)}
        onOpenDelete={() => setDeleteOpen(true)}
      />

      <FormInboxStatsStrip
        total={breakdown.total}
        pending={breakdown.NEW}
        valid={breakdown.VALID}
        invalid={breakdown.INVALID}
      />

      <div className={styles.filterBar}>
        <div className={styles.statusTabs} role="tablist" aria-label="Filtrar por estado">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.value}
              className={`${styles.statusTab} ${
                statusFilter === tab.value ? styles.statusTabActive : ''
              }`}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className={styles.monthControl}>
          <label htmlFor="form-month-filter">Mes:</label>
          <input
            id="form-month-filter"
            type="month"
            className={styles.monthInput}
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
            data-testid="form-month-input"
          />
          {month ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<X size={13} />}
              onClick={() => {
                setMonth('');
                setPage(1);
              }}
              aria-label="Limpiar filtro mensual"
            >
              Todos
            </Button>
          ) : null}
        </div>
      </div>

      {formQuery.isLoading || entriesQuery.isLoading ? (
        <Skeleton variant="card" height={240} />
      ) : formQuery.isError ? (
        <EmptyState
          icon={<ClipboardCheck size={22} />}
          title="No se pudo cargar el formulario"
          description="Verifica que el formulario exista y que tengas permisos en esta carpeta."
        />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck size={22} />}
          title="Sin entradas registradas"
          description={
            month || statusFilter !== 'ALL'
              ? 'No hay envíos que coincidan con el mes o estado seleccionado.'
              : 'Comparte el endpoint público desde "Integrar en web" para comenzar a recibir entradas.'
          }
        />
      ) : (
        <FormEntriesTable
          form={form}
          entries={entries}
          page={entriesQuery.data?.page ?? page}
          totalPages={entriesQuery.data?.totalPages ?? 1}
          totalEntries={entriesQuery.data?.total ?? entries.length}
          isDispatching={dispatchMutation.isPending}
          canResolve={canResolve}
          canDeleteEntry={canDeleteEntry}
          onSelectEntry={setActiveEntry}
          onQuickDispatch={(entryId) => void handleQuickDispatch(entryId)}
          onDeleteEntry={setEntryToDelete}
          onPageChange={setPage}
        />
      )}

      <FormInboxDialogs
        form={form}
        resolvedFormId={resolvedFormId}
        totalEntries={breakdown.total}
        embedOpen={embedOpen}
        onEmbedOpenChange={setEmbedOpen}
        editOpen={editOpen}
        onEditOpenChange={setEditOpen}
        deleteOpen={deleteOpen}
        onDeleteOpenChange={setDeleteOpen}
        onFormDeleted={() => navigate(backHref, { replace: true })}
        activeEntry={activeEntry}
        onClearActiveEntry={() => setActiveEntry(null)}
        canResolve={canResolve}
        onConflictRefresh={() => {
          void entriesQuery.refetch();
          if (needsSummaryFetch) void summaryQuery.refetch();
        }}
        entryToDelete={entryToDelete}
        onClearEntryToDelete={() => setEntryToDelete(null)}
        onEntryDeleted={(deletedId) => {
          if (activeEntry?.id === deletedId) setActiveEntry(null);
          if (needsSummaryFetch) void summaryQuery.refetch();
        }}
      />
    </div>
  );
};

export default FormInboxPage;
