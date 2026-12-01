import React from 'react';
import { useSearchParams } from 'react-router';
import { BarChart3, RefreshCw } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useFormsReportsOverviewQuery } from '../../queries/useReportsQueries';
import type { ReportPeriodType } from '../../types/reports';
import { ReportOverviewTables } from './ReportOverviewTables';
import { ReportPeriodControls } from './ReportPeriodControls';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatPct,
  getDefaultReportPeriod,
} from './reportFormatters';
import styles from './ReportsPages.module.css';
import sectionStyles from './ReportsSections.module.css';

/**
 * Vista consolidada global de Reportes de Formularios (`/reports`), exclusiva para `ADMIN` y `MANAGER`.
 */
export const FormsReportsOverviewPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const periodType: ReportPeriodType =
    searchParams.get('periodType') === 'year' ? 'year' : 'month';
  const period = searchParams.get('period')?.trim() || getDefaultReportPeriod(periodType);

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
          <section className={sectionStyles.kpiGrid} aria-label="Indicadores globales del período">
            <div className={`${sectionStyles.kpiCard} ${sectionStyles.kpiForm}`}>
              <span className={sectionStyles.kpiLabel}>Formularios activos</span>
              <span className={sectionStyles.kpiValue}>
                {formatCount(overview.totals.activeFormsCount)} /{' '}
                {formatCount(overview.totals.formsCount)}
              </span>
              <span className={sectionStyles.kpiSub}>con movimiento en {overview.period.label}</span>
            </div>

            <div className={`${sectionStyles.kpiCard} ${sectionStyles.kpiAccent}`} data-testid="overview-kpi-received">
              <span className={sectionStyles.kpiLabel}>Solicitudes recibidas</span>
              <span className={sectionStyles.kpiValue}>{formatCount(overview.totals.received)}</span>
              <span className={sectionStyles.kpiSub}>
                <span
                  className={
                    (overview.totals.receivedDeltaPct ?? 0) > 0
                      ? sectionStyles.deltaUp
                      : (overview.totals.receivedDeltaPct ?? 0) < 0
                      ? sectionStyles.deltaDown
                      : ''
                  }
                >
                  {formatDeltaPct(overview.totals.receivedDeltaPct)}
                </span>{' '}
                vs. {overview.period.previousLabel}
              </span>
            </div>

            <div className={`${sectionStyles.kpiCard} ${sectionStyles.kpiOk}`} data-testid="overview-kpi-resolved">
              <span className={sectionStyles.kpiLabel}>Resueltas en período</span>
              <span className={sectionStyles.kpiValue}>{formatCount(overview.totals.resolved)}</span>
              <span className={sectionStyles.kpiSub}>
                {formatDeltaPct(overview.totals.resolvedDeltaPct)} vs. previo
              </span>
            </div>

            <div
              className={`${sectionStyles.kpiCard} ${
                overview.totals.pendingBacklog > 0 ? sectionStyles.kpiWarn : sectionStyles.kpiOk
              }`}
            >
              <span className={sectionStyles.kpiLabel}>Pendientes al corte</span>
              <span className={sectionStyles.kpiValue}>{formatCount(overview.totals.pendingBacklog)}</span>
              <span className={sectionStyles.kpiSub}>
                Resolución cohorte: {formatPct(overview.totals.resolutionRatePct)}
              </span>
            </div>

            <div className={`${sectionStyles.kpiCard} ${sectionStyles.kpiAccent}`}>
              <span className={sectionStyles.kpiLabel}>Tiempo mediano</span>
              <span className={sectionStyles.kpiValue}>
                {formatHoursDuration(overview.totals.medianResponseHours)}
              </span>
              <span className={sectionStyles.kpiSub}>atención global del equipo</span>
            </div>
          </section>

          <ReportOverviewTables overview={overview} periodType={periodType} period={period} />
        </>
      )}
    </div>
  );
};

export default FormsReportsOverviewPage;
