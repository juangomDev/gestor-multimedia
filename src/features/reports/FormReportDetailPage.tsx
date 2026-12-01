import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, BarChart3, Download, Eye, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { buttonClasses } from '../../components/ui/buttonClasses';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import { useFormsListQuery } from '../../queries/useFormsQueries';
import { useFormAnalyticalReportQuery } from '../../queries/useReportsQueries';
import type { ReportPeriodType } from '../../types/reports';
import { downloadFormReportPdfLazy } from './pdf/reportPdfClient';
import { ReportAnalystsAndOrigin } from './ReportAnalystsAndOrigin';
import { ReportFieldBreakdowns } from './ReportFieldBreakdowns';
import { ReportKpiStrip } from './ReportKpiStrip';
import { ReportPdfPreviewModal } from './ReportPdfPreviewModal';
import { ReportPeriodControls } from './ReportPeriodControls';
import { ReportTimelineChart } from './ReportTimelineChart';
import { formatCount, getDefaultReportPeriod } from './reportFormatters';
import styles from './ReportsPages.module.css';
import sectionStyles from './ReportsSections.module.css';

/**
 * Dashboard analítico por formulario (`/reports/:formId`), exclusivo para `ADMIN` y `MANAGER`.
 */
export const FormReportDetailPage: React.FC = () => {
  const { formId = '' } = useParams<{ formId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const periodType: ReportPeriodType =
    searchParams.get('periodType') === 'year' ? 'year' : 'month';
  const period = searchParams.get('period')?.trim() || getDefaultReportPeriod(periodType);

  const formsListQuery = useFormsListQuery({ limit: 100 });
  const reportQuery = useFormAnalyticalReportQuery(formId, { periodType, period });
  const report = reportQuery.data;

  const updateParams = (nextType: ReportPeriodType, nextPeriod: string) => {
    setSearchParams({ periodType: nextType, period: nextPeriod }, { replace: true });
  };

  const handleChangePeriodType = (nextType: ReportPeriodType) => {
    const nextPeriod =
      nextType === 'year'
        ? period.slice(0, 4) || getDefaultReportPeriod('year')
        : /^\d{4}-\d{2}$/.test(period)
        ? period
        : `${period.slice(0, 4) || getDefaultReportPeriod('year')}-${getDefaultReportPeriod('month').slice(5, 7)}`;
    updateParams(nextType, nextPeriod);
  };

  const handleDownloadPdf = async () => {
    if (!report) return;
    setDownloadingPdf(true);
    try {
      const filename = await downloadFormReportPdfLazy(report, {
        generatedBy: user?.username || 'Administrador',
      });
      showToast(`Reporte PDF descargado: ${filename}`, 'success');
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo generar el reporte PDF.',
        'error'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const formsCatalog = formsListQuery.data ?? [];

  return (
    <div className={styles.page} data-testid="form-report-detail-page">
      <header className={styles.header}>
        <div className={styles.headingCluster}>
          <div className={styles.titleRow}>
            <Link
              to={`/reports?periodType=${periodType}&period=${encodeURIComponent(period)}`}
              className={buttonClasses({ variant: 'ghost', size: 'sm', hasLeadingIcon: true })}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Consolidado</span>
            </Link>
            <h1 className={styles.title}>{report?.form.title || 'Reporte de formulario'}</h1>
            {report?.form.slug ? (
              <Badge artifactDot="form" mono>
                /{report.form.slug}
              </Badge>
            ) : null}
          </div>
          {report ? (
            <p className={styles.subtitle}>
              {report.period.label}
              {report.form.folderName ? ` · Carpeta ${report.form.folderName}` : ''} ·{' '}
              {formatCount(report.form.totalHistoricalEntries)} registros históricos totales
            </p>
          ) : null}
        </div>

        <div className={styles.actionsCluster}>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            loading={reportQuery.isFetching}
            onClick={() => void reportQuery.refetch()}
          >
            Actualizar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon={<Eye size={14} />}
            disabled={!report}
            onClick={() => setPreviewOpen(true)}
            data-testid="preview-report-pdf-btn"
          >
            Vista previa PDF
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Download size={14} />}
            disabled={!report}
            loading={downloadingPdf}
            onClick={() => void handleDownloadPdf()}
            data-testid="download-report-pdf-btn"
          >
            Descargar PDF
          </Button>
        </div>
      </header>

      <ReportPeriodControls
        periodType={periodType}
        period={period}
        periodMeta={report?.period}
        onChangePeriodType={handleChangePeriodType}
        onChangePeriod={(nextPeriod) => updateParams(periodType, nextPeriod)}
        leftSlot={
          formsCatalog.length > 0 ? (
            <select
              aria-label="Cambiar de formulario"
              className={styles.formSelect}
              value={report?.form.id || formId}
              onChange={(e) => {
                if (e.target.value) {
                  navigate(
                    `/reports/${encodeURIComponent(e.target.value)}?periodType=${periodType}&period=${encodeURIComponent(period)}`
                  );
                }
              }}
              data-testid="report-form-selector"
            >
              {formsCatalog.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title} (/{f.slug})
                </option>
              ))}
            </select>
          ) : null
        }
      />

      {reportQuery.isLoading ? (
        <Skeleton variant="card" height={320} />
      ) : reportQuery.isError || !report ? (
        <EmptyState
          icon={<BarChart3 size={22} />}
          title="No se pudo cargar el reporte del formulario"
          description="Verifica que el formulario exista y que tengas permisos de lectura sobre su carpeta."
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => void reportQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        />
      ) : (
        <>
          <section className={styles.narrativeCard} aria-label="Resumen ejecutivo">
            <span className={styles.narrativeEyebrow}>Resumen ejecutivo</span>
            <h2 className={styles.narrativeHeadline}>{report.narrative.headline}</h2>
            <div className={styles.narrativeBody}>
              {report.narrative.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            {report.narrative.highlights.length > 0 ? (
              <div className={styles.highlightsRow}>
                {report.narrative.highlights.map((h, idx) => (
                  <span
                    key={idx}
                    className={`${styles.highlightChip} ${
                      h.tone === 'ok'
                        ? styles.highlightOk
                        : h.tone === 'warn'
                        ? styles.highlightWarn
                        : styles.highlightInfo
                    }`}
                  >
                    {h.text}
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          <ReportKpiStrip report={report} />

          <section className={sectionStyles.sectionCard}>
            <div className={sectionStyles.sectionHeader}>
              <div>
                <h2 className={sectionStyles.sectionTitle}>
                  {report.timeline.granularity === 'day'
                    ? 'Evolución diaria del período'
                    : 'Evolución mensual del año'}
                </h2>
                <p className={sectionStyles.sectionSub}>
                  Solicitudes ingresadas (por fecha de envío) frente a dictámenes cerrados (por
                  fecha de resolución).
                </p>
              </div>
            </div>
            <ReportTimelineChart
              buckets={report.timeline.buckets}
              granularity={report.timeline.granularity}
              peakReceivedBucket={report.timeline.peakReceivedBucket}
              peakResolvedBucket={report.timeline.peakResolvedBucket}
            />
          </section>

          <ReportAnalystsAndOrigin report={report} />
          <ReportFieldBreakdowns report={report} />

          <ReportPdfPreviewModal
            open={previewOpen}
            onOpenChange={setPreviewOpen}
            report={report}
            generatedBy={user?.username || 'Administrador'}
          />
        </>
      )}
    </div>
  );
};

export default FormReportDetailPage;
