import React from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowRight, BarChart3, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useFormsReportsOverviewQuery } from '../../queries/useReportsQueries';
import type { ReportPeriodType } from '../../types/reports';
import { ReportHorizontalBars } from './ReportHorizontalBars';
import { ReportPeriodControls } from './ReportPeriodControls';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatPct,
  getDefaultReportPeriod,
} from './reportFormatters';
import styles from './ReportsPages.module.css';

/**
 * Vista consolidada global de Reportes de Formularios (`/reports`), exclusiva para `ADMIN` y `MANAGER`.
 * Presenta KPIs globales, tabla comparativa por formulario y ranking consolidado de colaboradores.
 */
export const FormsReportsOverviewPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const periodType: ReportPeriodType =
    searchParams.get('periodType') === 'year' ? 'year' : 'month';
  const period =
    searchParams.get('period')?.trim() || getDefaultReportPeriod(periodType);

  const overviewQuery = useFormsReportsOverviewQuery({ periodType, period });
  const overview = overviewQuery.data;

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

  return (
    <div className={styles.page} data-testid="forms-reports-overview-page">
      <header className={styles.header}>
        <div className={styles.headingCluster}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Reportes de Formularios</h1>
            <Badge tone="accent">Solo analítico</Badge>
          </div>
          <p className={styles.subtitle}>
            Monitoreo consolidado de demanda, productividad por colaborador, origen y tiempos de respuesta.
          </p>
        </div>

        <div className={styles.actionsCluster}>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={14} />}
            loading={overviewQuery.isFetching}
            onClick={() => void overviewQuery.refetch()}
          >
            Actualizar
          </Button>
        </div>
      </header>

      <ReportPeriodControls
        periodType={periodType}
        period={period}
        periodMeta={overview?.period}
        onChangePeriodType={handleChangePeriodType}
        onChangePeriod={(nextPeriod) => updateParams(periodType, nextPeriod)}
      />

      {overviewQuery.isLoading ? (
        <Skeleton variant="card" height={260} />
      ) : overviewQuery.isError || !overview ? (
        <EmptyState
          icon={<BarChart3 size={22} />}
          title="No se pudo cargar el consolidado de reportes"
          description="Verifica la conectividad con /api/v1/forms/reports/overview y tus permisos de gestión."
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw size={14} />}
              onClick={() => void overviewQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        />
      ) : overview.forms.length === 0 ? (
        <EmptyState
          icon={<BarChart3 size={22} />}
          title="Aún no tienes formularios visibles"
          description="Crea o accede a una carpeta con formularios dinámicos para generar reportes analíticos."
        />
      ) : (
        <>
          <section className={styles.kpiGrid} aria-label="Indicadores globales del período">
            <div className={`${styles.kpiCard} ${styles.kpiForm}`}>
              <span className={styles.kpiLabel}>Formularios activos</span>
              <span className={styles.kpiValue}>
                {formatCount(overview.totals.activeFormsCount)} /{' '}
                {formatCount(overview.totals.formsCount)}
              </span>
              <span className={styles.kpiSub}>con movimiento en {overview.period.label}</span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiAccent}`} data-testid="overview-kpi-received">
              <span className={styles.kpiLabel}>Solicitudes recibidas</span>
              <span className={styles.kpiValue}>{formatCount(overview.totals.received)}</span>
              <span className={styles.kpiSub}>
                <span
                  className={
                    (overview.totals.receivedDeltaPct ?? 0) > 0
                      ? styles.deltaUp
                      : (overview.totals.receivedDeltaPct ?? 0) < 0
                        ? styles.deltaDown
                        : ''
                  }
                >
                  {formatDeltaPct(overview.totals.receivedDeltaPct)}
                </span>{' '}
                vs. {overview.period.previousLabel}
              </span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiOk}`} data-testid="overview-kpi-resolved">
              <span className={styles.kpiLabel}>Resueltas en período</span>
              <span className={styles.kpiValue}>{formatCount(overview.totals.resolved)}</span>
              <span className={styles.kpiSub}>
                {formatDeltaPct(overview.totals.resolvedDeltaPct)} vs. previo
              </span>
            </div>

            <div
              className={`${styles.kpiCard} ${
                overview.totals.pendingBacklog > 0 ? styles.kpiWarn : styles.kpiOk
              }`}
            >
              <span className={styles.kpiLabel}>Pendientes al corte</span>
              <span className={styles.kpiValue}>{formatCount(overview.totals.pendingBacklog)}</span>
              <span className={styles.kpiSub}>
                Resolución cohorte: {formatPct(overview.totals.resolutionRatePct)}
              </span>
            </div>

            <div className={`${styles.kpiCard} ${styles.kpiAccent}`}>
              <span className={styles.kpiLabel}>Tiempo mediano</span>
              <span className={styles.kpiValue}>
                {formatHoursDuration(overview.totals.medianResponseHours)}
              </span>
              <span className={styles.kpiSub}>atención global del equipo</span>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Comparativa por formulario</h2>
                <p className={styles.sectionSub}>
                  Selecciona cualquier formulario para abrir su dashboard completo y descargar el PDF.
                </p>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table} data-testid="overview-forms-table">
                <thead>
                  <tr>
                    <th>Formulario</th>
                    <th style={{ textAlign: 'right' }}>Recibidas</th>
                    <th style={{ textAlign: 'right' }}>Resueltas</th>
                    <th style={{ textAlign: 'right' }}>Pendientes</th>
                    <th style={{ textAlign: 'right' }}>Aprobación</th>
                    <th style={{ textAlign: 'right' }}>Mediana</th>
                    <th>Líder</th>
                    <th>Origen principal</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {overview.forms.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.primaryCell}>{item.title}</div>
                        <div className={styles.mutedCell}>
                          /{item.slug}
                          {item.folderName ? ` · ${item.folderName}` : ''}
                        </div>
                      </td>
                      <td className={styles.numCell}>
                        <div>{formatCount(item.received)}</div>
                        <div className={styles.mutedCell}>
                          {formatDeltaPct(item.receivedDeltaPct)}
                        </div>
                      </td>
                      <td className={styles.numCell}>{formatCount(item.resolved)}</td>
                      <td className={styles.numCell}>{formatCount(item.pendingBacklog)}</td>
                      <td className={styles.numCell}>{formatPct(item.approvalRatePct)}</td>
                      <td className={styles.numCell}>
                        {formatHoursDuration(item.medianResponseHours)}
                      </td>
                      <td>
                        {item.topAnalyst ? (
                          <>
                            <span className={styles.primaryCell}>{item.topAnalyst.username}</span>{' '}
                            <span className={styles.mutedCell}>({item.topAnalyst.count})</span>
                          </>
                        ) : (
                          <span className={styles.mutedCell}>—</span>
                        )}
                      </td>
                      <td>
                        {item.topOrigin ? (
                          <>
                            <span>{item.topOrigin.value}</span>{' '}
                            <span className={styles.mutedCell}>({item.topOrigin.count})</span>
                          </>
                        ) : (
                          <span className={styles.mutedCell}>—</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link
                          to={`/reports/${item.id}?periodType=${periodType}&period=${encodeURIComponent(period)}`}
                        >
                          <Button variant="secondary" size="sm" iconRight={<ArrowRight size={13} />}>
                            Ver dashboard
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Productividad consolidada por colaborador</h2>
                <p className={styles.sectionSub}>
                  Suma de solicitudes resueltas en todos los formularios visibles durante{' '}
                  {overview.period.label}.
                </p>
              </div>
            </div>

            {overview.analystsGlobal.length === 0 ? (
              <p className={styles.sectionSub}>
                No se registraron dictámenes cerrados en este período.
              </p>
            ) : (
              <div className={styles.twoColGrid}>
                <ReportHorizontalBars
                  items={overview.analystsGlobal.map((a) => ({
                    key: a.userId ?? a.username,
                    label: a.username,
                    value: a.resolvedCount,
                    pct: a.sharePct,
                    tone: 'accent',
                  }))}
                  maxItems={10}
                />

                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Colaborador</th>
                        <th style={{ textAlign: 'right' }}>Resueltas</th>
                        <th style={{ textAlign: 'right' }}>% Part.</th>
                        <th style={{ textAlign: 'right' }}>Formularios</th>
                        <th style={{ textAlign: 'right' }}>Mediana</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.analystsGlobal.map((a) => (
                        <tr key={a.userId ?? a.username}>
                          <td className={styles.primaryCell}>{a.username}</td>
                          <td className={styles.numCell}>{formatCount(a.resolvedCount)}</td>
                          <td className={styles.numCell}>{formatPct(a.sharePct)}</td>
                          <td className={styles.numCell}>{formatCount(a.formsWorked)}</td>
                          <td className={styles.numCell}>
                            {formatHoursDuration(a.medianResponseHours)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default FormsReportsOverviewPage;
