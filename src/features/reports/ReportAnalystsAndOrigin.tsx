import React from 'react';
import { Clock } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import type { FormAnalyticalReport } from '../../types/reports';
import { ReportHorizontalBars } from './ReportHorizontalBars';
import {
  formatCount,
  formatHoursDuration,
  formatIsoDateEs,
  formatPct,
} from './reportFormatters';
import styles from './ReportsSections.module.css';

export interface ReportAnalystsAndOriginProps {
  report: FormAnalyticalReport;
}

/** Secciones 4 y 5 del dashboard analítico: Analistas, Origen, SLA y Pendientes rezagados. */
export const ReportAnalystsAndOrigin: React.FC<ReportAnalystsAndOriginProps> = ({ report }) => (
  <>
    <div className={styles.twoColGrid}>
      <section className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Productividad por colaborador / analista</h2>
            <p className={styles.sectionSub}>
              Base: {formatCount(report.kpis.resolved)} solicitudes resueltas en {report.period.label}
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
          <p className={styles.sectionSub}>No hubo resoluciones registradas en este período.</p>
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
                    <th className={styles.thRight}>Resueltas</th>
                    <th className={styles.thRight}>%</th>
                    <th className={styles.thRight}>VALID</th>
                    <th className={styles.thRight}>INVALID</th>
                    <th className={styles.thRight}>Mediana</th>
                  </tr>
                </thead>
                <tbody>
                  {report.analysts.map((a) => (
                    <tr key={a.userId ?? a.username}>
                      <td className={styles.primaryCell}>{a.username}</td>
                      <td className={styles.numCell}>{formatCount(a.resolvedCount)}</td>
                      <td className={styles.numCell}>{formatPct(a.sharePct)}</td>
                      <td className={styles.numCell}>{formatCount(a.byStatus.VALID ?? 0)}</td>
                      <td className={styles.numCell}>{formatCount(a.byStatus.INVALID ?? 0)}</td>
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
          {report.originBreakdown ? <Badge mono>Recibidas</Badge> : null}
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
                  <th className={styles.thRight}>Espera</th>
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
  </>
);
