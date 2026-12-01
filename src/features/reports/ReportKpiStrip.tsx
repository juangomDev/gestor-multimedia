import React from 'react';
import type { FormAnalyticalReport } from '../../types/reports';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatPct,
} from './reportFormatters';
import styles from './ReportsSections.module.css';

export interface ReportKpiStripProps {
  report: FormAnalyticalReport;
}

export const ReportKpiStrip: React.FC<ReportKpiStripProps> = ({ report }) => (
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
);
