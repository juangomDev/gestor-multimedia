import React, { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { useToast } from '../../context/useToast';
import { triggerBlobDownload } from '../../utils/download';
import type { FormAnalyticalReport } from '../../types/reports';
import { buildReportPdfFilename } from './reportFormatters';
import { generateFormReportPdfBlobLazy } from './pdf/reportPdfClient';
import styles from './ReportsSections.module.css';

export interface ReportPdfPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: FormAnalyticalReport;
  generatedBy: string;
}

/**
 * Visor modal del Reporte Analítico PDF (`jsPDF` diferido).
 * Congela la instantánea al abrir para evitar regeneraciones cada 30 s en períodos abiertos
 * y reutiliza el `Blob` ya generado al descargar.
 */
export const ReportPdfPreviewModal: React.FC<ReportPdfPreviewModalProps> = ({
  open,
  onOpenChange,
  report,
  generatedBy,
}) => {
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState<FormAnalyticalReport>(report);
  const [trackedOpen, setTrackedOpen] = useState(open);
  const [previewState, setPreviewState] = useState<{
    key: string;
    blob: Blob | null;
    blobUrl: string | null;
    error: string | null;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);

  if (trackedOpen !== open) {
    setTrackedOpen(open);
    if (open) setSnapshot(report);
  }

  const renderKey = `${snapshot.form.id}:${snapshot.period.value}:${snapshot.generatedAt}:${generatedBy}`;
  const hasNewerData = open && report.generatedAt !== snapshot.generatedAt;

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    let activeUrl: string | null = null;

    void generateFormReportPdfBlobLazy(snapshot, { generatedBy })
      .then((blob) => {
        if (cancelled) return;
        activeUrl = URL.createObjectURL(blob);
        setPreviewState({ key: renderKey, blob, blobUrl: activeUrl, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPreviewState({
          key: renderKey,
          blob: null,
          blobUrl: null,
          error:
            err instanceof Error ? err.message : 'No se pudo generar la vista previa del PDF.',
        });
      });

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [open, snapshot, generatedBy, renderKey]);

  const activeState = previewState?.key === renderKey ? previewState : null;
  const loading = open && activeState === null;
  const blobUrl = activeState?.blobUrl ?? null;
  const error = activeState?.error ?? null;
  const filename = buildReportPdfFilename(snapshot.form.slug, snapshot.period.value);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob =
        activeState?.blob ?? (await generateFormReportPdfBlobLazy(snapshot, { generatedBy }));
      triggerBlobDownload(blob, filename);
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo descargar el reporte PDF.',
        'error'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Vista previa · ${snapshot.form.title}`}
      description={`Reporte analítico ${snapshot.period.label} (${
        snapshot.period.isClosed ? 'foto al cierre del período' : 'corte en curso'
      })`}
      size="xl"
      contentClassName={styles.pdfDialogWide}
      footer={
        <div className={styles.modalFooter}>
          <span className={styles.modalFooterMeta}>{filename}</span>
          <div className={styles.modalFooterActions}>
            {hasNewerData ? (
              <Button
                variant="ghost"
                size="sm"
                icon={<RefreshCw size={13} />}
                onClick={() => setSnapshot(report)}
              >
                Actualizar vista
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Download size={14} />}
              loading={downloading}
              onClick={() => void handleDownload()}
            >
              Descargar PDF
            </Button>
          </div>
        </div>
      }
    >
      <div className={styles.pdfFrameWrap}>
        {loading ? (
          <span className={styles.subtitle}>Generando documento PDF vectorial...</span>
        ) : error ? (
          <span className={styles.subtitle}>{error}</span>
        ) : blobUrl ? (
          <iframe
            className={styles.pdfFrame}
            src={blobUrl}
            title={`Vista previa del reporte PDF de ${snapshot.form.title}`}
          />
        ) : null}
      </div>
    </Dialog>
  );
};
