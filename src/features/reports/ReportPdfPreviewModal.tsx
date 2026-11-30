import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import type { FormAnalyticalReport } from '../../types/reports';
import { buildReportPdfFilename } from './reportFormatters';
import {
  downloadFormReportPdfLazy,
  generateFormReportPdfBlobLazy,
} from './pdf/reportPdfClient';
import styles from './ReportsPages.module.css';

export interface ReportPdfPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: FormAnalyticalReport;
  generatedBy: string;
}

/**
 * Visor modal del Reporte Analítico PDF (`jsPDF` + `jspdf-autotable` diferido),
 * con gestión estricta de `URL.createObjectURL` / `URL.revokeObjectURL`.
 */
export const ReportPdfPreviewModal: React.FC<ReportPdfPreviewModalProps> = ({
  open,
  onOpenChange,
  report,
  generatedBy,
}) => {
  const renderKey = `${report.form.id}:${report.period.value}:${report.generatedAt}:${generatedBy}`;
  const [previewState, setPreviewState] = useState<{
    key: string;
    blobUrl: string | null;
    error: string | null;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    let activeUrl: string | null = null;

    void generateFormReportPdfBlobLazy(report, { generatedBy })
      .then((blob) => {
        if (cancelled) return;
        activeUrl = URL.createObjectURL(blob);
        setPreviewState({ key: renderKey, blobUrl: activeUrl, error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPreviewState({
          key: renderKey,
          blobUrl: null,
          error:
            err instanceof Error ? err.message : 'No se pudo generar la vista previa del PDF.',
        });
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [open, report, generatedBy, renderKey]);

  const activeState = previewState?.key === renderKey ? previewState : null;
  const loading = open && activeState === null;
  const blobUrl = activeState?.blobUrl ?? null;
  const error = activeState?.error ?? null;

  const filename = buildReportPdfFilename(report.form.slug, report.period.value);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadFormReportPdfLazy(report, { generatedBy });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Vista previa · ${report.form.title}`}
      description={`Reporte analítico ${report.period.label} (${
        report.period.isClosed ? 'foto al cierre del período' : 'corte en curso'
      })`}
      size="xl"
      contentClassName={styles.pdfDialogWide}
      footer={
        <div className={styles.modalFooter}>
          <span className={styles.modalFooterMeta}>{filename}</span>
          <div className={styles.modalFooterActions}>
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
            title={`Vista previa del reporte PDF de ${report.form.title}`}
          />
        ) : null}
      </div>
    </Dialog>
  );
};
