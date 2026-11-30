import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Download,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../context/useAuth';
import { useToast } from '../../context/useToast';
import { useFormsListQuery } from '../../queries/useFormsQueries';
import { useFormAnalyticalReportQuery } from '../../queries/useReportsQueries';
import type { ReportPeriodType } from '../../types/reports';
import { downloadFormReportPdfLazy } from './pdf/reportPdfClient';
import { ReportHorizontalBars } from './ReportHorizontalBars';
import { ReportPdfPreviewModal } from './ReportPdfPreviewModal';
import { ReportPeriodControls } from './ReportPeriodControls';
import { ReportTimelineChart } from './ReportTimelineChart';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatIsoDateEs,
  formatPct,
  getDefaultReportPeriod,
} from './reportFormatters';
import styles from './ReportsPages.module.css';

/**
 * Dashboard analítico verboso por formulario (`/reports/:formId`), exclusivo para `ADMIN` y `MANAGER`.
 * Presenta narrativa ejecutiva, KPIs con deltas, evolución SVG, productividad por colaborador,
 * procedencia/origen, SLA, rezagos, desglose automático de campos y descarga/vista previa PDF.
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
  const period =
    searchParams.get('period')?.trim() || getDefaultReportPeriod(periodType);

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
            <Link to={`/reports?periodType=${periodType}&period=${encodeURIComponent(period)}`}>
              <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />}>
                Consolidado
              </Button>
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
                    `/reports/${e.target.value}?periodType=${periodType}&period=${encodeURIComponent(period)}`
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
          {/* 1. Resumen Ejecutivo Narrativo */}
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

          {/* 2. Banda de 5 KPIs */}
          <section className={styles.kpiGrid} aria-label="Indicadores clave del período">
            <div className={`${styles.kpiCard} ${styles.kpiAccent}`}>
              <span className={styles.kpiLabel}>Recibidas</span>
              <span className={styles.kpiValue}>{formatCount(report.kpis.received)}</span>
              <span className={styles.kpiSub}>
                <span
                  className={
                    (report.kpis.receivedDeltaPct ?? 0) > 0
                      ? styles.deltaUp
                      : (report.kpis.receivedDeltaPct ?? 0) < 0
                        ? styles.deltaDown
                        : ''
                  }
                >
                  {formatDeltaPct(report.kpis.receivedDeltaPct)}
                </span>{' '}
                vs. {report.period.previousLabel} ({formatCount(report.kpis.receivedPrevious)})
              </span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiOk}`}>
              <span className={styles.kpiLabel}>Resueltas</span>
              <span className={styles.kpiValue}>{formatCount(report.kpis.resolved)}</span>
              <span className={styles.kpiSub}>
                {formatDeltaPct(report.kpis.resolvedDeltaPct)} vs. previo (
                {formatCount(report.kpis.resolvedPrevious)})
              </span>
            </div>

            <div
              className={`${styles.kpiCard} ${
                report.kpis.pendingBacklogTotal > 0 ? styles.kpiWarn : styles.kpiOk
              }`}
            >
              <span className={styles.kpiLabel}>Pendientes al corte</span>
              <span className={styles.kpiValue}>
                {formatCount(report.kpis.pendingBacklogTotal)}
              </span>
              <span className={styles.kpiSub}>
                {report.kpis.pendingBacklogPrior > 0
                  ? `${formatCount(report.kpis.pendingBacklogPrior)} de períodos previos`
                  : `${formatCount(report.kpis.cohortPending)} de este período`}
              </span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiOk}`}>
              <span className={styles.kpiLabel}>Tasa de aprobación</span>
              <span className={styles.kpiValue}>{formatPct(report.kpis.approvalRatePct)}</span>
              <span className={styles.kpiSub}>
                Resolución cohorte: {formatPct(report.kpis.resolutionRatePct)}
              </span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiAccent}`}>
              <span className={styles.kpiLabel}>Tiempo mediano</span>
              <span className={styles.kpiValue}>
                {formatHoursDuration(report.kpis.medianResponseHours)}
              </span>
              <span className={styles.kpiSub}>
                Prom: {formatHoursDuration(report.kpis.avgResponseHours)} · P90:{' '}
                {formatHoursDuration(report.kpis.p90ResponseHours)}
              </span>
            </div>
          </section>

          {/* 3. Evolución Temporal */}
          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>
                  {report.timeline.granularity === 'day'
                    ? 'Evolución diaria del período'
                    : 'Evolución mensual del año'}
                </h2>
                <p className={styles.sectionSub}>
                  Solicitudes ingresadas (por fecha de envío) frente a dictámenes cerrados (por fecha de resolución).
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

          {/* 4. Dúo Central: Analistas + Procedencia/Origen */}
          <div className={styles.twoColGrid}>
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Productividad por colaborador / analista</h2>
                  <p className={styles.sectionSub}>
                    Base: {formatCount(report.kpis.resolved)} solicitudes resueltas en{' '}
                    {report.period.label}
                  </p>
                </div>
                <div className={styles.legendRow}>
                  <span className={styles.legendItem}>
                    <span className={styles.legendSwatchRes} aria-hidden="true" />
                    Válidas
                  </span>
                  <span className={styles.legendItem}>
                    <span className={styles.legendSwatchInv} aria-hidden="true" />
                    Descartadas
                  </span>
                </div>
              </div>

              {report.analysts.length === 0 ? (
                <p className={styles.sectionSub}>
                  No hubo resoluciones registradas en este período.
                </p>
              ) : (
                <>
                  <ReportHorizontalBars
                    stacked
                    items={report.analysts.map((a) => ({
                      key: a.userId ?? a.username,
                      label: a.username,
                      value: a.resolvedCount,
                      secondaryValue: a.byStatus.INVALID ?? 0,
                      pct: a.sharePct,
                    }))}
                    maxItems={10}
                  />

                  <div className={styles.tableWrap}>
                    <table className={styles.table} data-testid="analysts-table">
                      <thead>
                        <tr>
                          <th>Colaborador</th>
                          <th style={{ textAlign: 'right' }}>Resueltas</th>
                          <th style={{ textAlign: 'right' }}>%</th>
                          <th style={{ textAlign: 'right' }}>VALID</th>
                          <th style={{ textAlign: 'right' }}>INVALID</th>
                          <th style={{ textAlign: 'right' }}>Mediana</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.analysts.map((a) => (
                          <tr key={a.userId ?? a.username}>
                            <td className={styles.primaryCell}>{a.username}</td>
                            <td className={styles.numCell}>{formatCount(a.resolvedCount)}</td>
                            <td className={styles.numCell}>{formatPct(a.sharePct)}</td>
                            <td className={styles.numCell}>{formatCount(a.byStatus.VALID ?? 0)}</td>
                            <td className={styles.numCell}>
                              {formatCount(a.byStatus.INVALID ?? 0)}
                            </td>
                            <td className={styles.numCell}>
                              {formatHoursDuration(a.medianResponseHours)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            <section className={styles.sectionCard} data-testid="origin-breakdown-card">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    {report.originBreakdown
                      ? `De dónde vienen · ${report.originBreakdown.label}`
                      : 'Procedencia / Origen'}
                  </h2>
                  <p className={styles.sectionSub}>
                    {report.originBreakdown
                      ? `Base: ${formatCount(report.originBreakdown.totalCounted)} recibidas con dato · ${formatCount(report.originBreakdown.distinctValues)} valores`
                      : 'Este formulario no declara un campo de entidad o ubicación en su esquema.'}
                  </p>
                </div>
                {report.originBreakdown ? (
                  <Badge mono>Recibidas</Badge>
                ) : null}
              </div>

              {report.originBreakdown && report.originBreakdown.items.length > 0 ? (
                <ReportHorizontalBars
                  items={report.originBreakdown.items.map((item) => ({
                    key: item.value,
                    label: item.value,
                    value: item.count,
                    pct: item.pct,
                    tone: 'ok',
                  }))}
                  maxItems={16}
                />
              ) : (
                <p className={styles.sectionSub}>Sin registros de procedencia en el período.</p>
              )}
            </section>
          </div>

          {/* 5. SLA y Pendientes Rezagados */}
          <div className={styles.twoColGrid}>
            <section className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Distribución de tiempos de respuesta (SLA)</h2>
                  <p className={styles.sectionSub}>
                    Promedio {formatHoursDuration(report.kpis.avgResponseHours)} · P90{' '}
                    {formatHoursDuration(report.kpis.p90ResponseHours)} · Máximo{' '}
                    {formatHoursDuration(report.kpis.maxResponseHours)}
                  </p>
                </div>
              </div>

              {report.slaDistribution.some((s) => s.count > 0) ? (
                <ReportHorizontalBars
                  items={report.slaDistribution.map((s) => ({
                    key: s.bucket,
                    label: s.label,
                    value: s.count,
                    pct: s.pct,
                    tone: s.bucket === '>7d' ? 'warn' : 'accent',
                  }))}
                  maxItems={4}
                />
              ) : (
                <p className={styles.sectionSub}>Sin resoluciones en el período para calcular SLA.</p>
              )}
            </section>

            <section className={styles.sectionCard} data-testid="stale-pending-card">
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Pendientes más antiguos al corte</h2>
                  <p className={styles.sectionSub}>
                    {report.stalePending.totalPending > 0
                      ? `${formatCount(report.stalePending.totalPending)} pendientes acumulados · máxima espera ${formatHoursDuration(report.stalePending.oldestAgeHours)}`
                      : 'Sin solicitudes pendientes al corte del período.'}
                  </p>
                </div>
                {report.stalePending.totalPending > 0 ? (
                  <Badge tone="warn">
                    <Clock size={11} aria-hidden="true" /> {report.stalePending.totalPending}
                  </Badge>
                ) : null}
              </div>

              {report.stalePending.items.length > 0 ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Ingreso</th>
                        <th>Resumen</th>
                        <th style={{ textAlign: 'right' }}>Espera</th>
                        <th>Corte</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.stalePending.items.map((item) => (
                        <tr key={item.id}>
                          <td className={styles.mutedCell}>{formatIsoDateEs(item.createdAt)}</td>
                          <td className={styles.primaryCell}>{item.summary}</td>
                          <td className={styles.numCell}>{formatHoursDuration(item.ageHours)}</td>
                          <td>
                            <Badge tone={item.fromPriorPeriod ? 'warn' : 'neutral'}>
                              {item.fromPriorPeriod ? 'Período anterior' : 'Actual'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          </div>

          {/* 6. Desglose Automático de Campos del Formulario */}
          {report.fieldBreakdowns.length > 0 ||
          report.arrayStats.length > 0 ||
          report.numericSummaries.length > 0 ? (
            <section
              className={styles.sectionCard}
              data-testid="field-breakdowns-section"
            >
              <div className={styles.sectionHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>Desglose analítico de campos del formulario</h2>
                  <p className={styles.sectionSub}>
                    Detectado automáticamente desde el esquema del formulario, indicando en cada bloque si la base corresponde a solicitudes recibidas o dictámenes resueltos.
                  </p>
                </div>
              </div>

              {report.arrayStats.length > 0 ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Bloque repetible</th>
                        <th style={{ textAlign: 'right' }}>Solicitudes</th>
                        <th style={{ textAlign: 'right' }}>Total ítems</th>
                        <th style={{ textAlign: 'right' }}>Promedio / solic.</th>
                        <th style={{ textAlign: 'right' }}>Máximo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.arrayStats.map((st) => (
                        <tr key={st.fieldName}>
                          <td className={styles.primaryCell}>{st.label}</td>
                          <td className={styles.numCell}>{formatCount(st.entriesWithItems)}</td>
                          <td className={styles.numCell}>{formatCount(st.totalItems)}</td>
                          <td className={styles.numCell}>{st.avgItemsPerEntry}</td>
                          <td className={styles.numCell}>{formatCount(st.maxItemsInEntry)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {report.fieldBreakdowns.length > 0 ? (
                <div className={styles.breakdownGrid}>
                  {report.fieldBreakdowns.map((section) => (
                    <div
                      key={`${section.source}-${section.parentArrayName ?? ''}-${section.fieldName}`}
                      className={styles.sectionCard}
                      style={{ padding: 'var(--space-4)' }}
                    >
                      <div className={styles.sectionHeader}>
                        <div>
                          <h3 className={styles.sectionTitle} style={{ fontSize: 'var(--text-sm)' }}>
                            {section.parentArrayName
                              ? `${section.parentArrayName} · ${section.label}`
                              : section.label}
                          </h3>
                          <p className={styles.sectionSub}>
                            Base: {formatCount(section.totalCounted)}{' '}
                            {section.universe === 'resolved' ? 'resueltas' : 'recibidas'} ·{' '}
                            {formatCount(section.distinctValues)} categorías
                          </p>
                        </div>
                        <Badge tone={section.universe === 'resolved' ? 'ok' : 'accent'}>
                          {section.universe === 'resolved' ? 'Dictamen' : 'Entrada'}
                        </Badge>
                      </div>
                      <ReportHorizontalBars
                        items={section.items.map((item) => ({
                          key: item.value,
                          label: item.value,
                          value: item.count,
                          pct: item.pct,
                          tone: section.universe === 'resolved' ? 'ok' : 'accent',
                        }))}
                        maxItems={16}
                      />
                    </div>
                  ))}
                </div>
              ) : null}

              {report.numericSummaries.length > 0 ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Campo numérico</th>
                        <th>Base</th>
                        <th style={{ textAlign: 'right' }}>N</th>
                        <th style={{ textAlign: 'right' }}>Mín</th>
                        <th style={{ textAlign: 'right' }}>Promedio</th>
                        <th style={{ textAlign: 'right' }}>Mediana</th>
                        <th style={{ textAlign: 'right' }}>Máx</th>
                        <th style={{ textAlign: 'right' }}>Suma</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.numericSummaries.map((n) => (
                        <tr key={`${n.source}-${n.parentArrayName ?? ''}-${n.fieldName}`}>
                          <td className={styles.primaryCell}>
                            {n.parentArrayName ? `${n.parentArrayName} · ${n.label}` : n.label}
                          </td>
                          <td>
                            <Badge tone={n.universe === 'resolved' ? 'ok' : 'accent'}>
                              {n.universe === 'resolved' ? 'Resueltas' : 'Recibidas'}
                            </Badge>
                          </td>
                          <td className={styles.numCell}>{formatCount(n.count)}</td>
                          <td className={styles.numCell}>{n.min}</td>
                          <td className={styles.numCell}>{n.avg}</td>
                          <td className={styles.numCell}>{n.median}</td>
                          <td className={styles.numCell}>{n.max}</td>
                          <td className={styles.numCell}>{n.sum}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ) : null}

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
