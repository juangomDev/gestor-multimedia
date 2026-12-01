import React from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { buttonClasses } from '../../components/ui/buttonClasses';
import type { FormsReportsOverview, ReportPeriodType } from '../../types/reports';
import { ReportHorizontalBars } from './ReportHorizontalBars';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatPct,
} from './reportFormatters';
import styles from './ReportsSections.module.css';

export interface ReportOverviewTablesProps {
  overview: FormsReportsOverview;
  periodType: ReportPeriodType;
  period: string;
}

/** Tablas comparativas de formularios y productividad consolidada de colaboradores. */
export const ReportOverviewTables: React.FC<ReportOverviewTablesProps> = ({
  overview,
  periodType,
  period,
}) => (
  <>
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
              <th className={styles.thRight}>Recibidas</th>
              <th className={styles.thRight}>Resueltas</th>
              <th className={styles.thRight}>Pendientes</th>
              <th className={styles.thRight}>Aprobación</th>
              <th className={styles.thRight}>Mediana</th>
              <th>Líder</th>
              <th>Origen principal</th>
              <th className={styles.thRight}>
                <span className="sr-only">Acciones</span>
              </th>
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
                  <div className={styles.mutedCell}>{formatDeltaPct(item.receivedDeltaPct)}</div>
                </td>
                <td className={styles.numCell}>{formatCount(item.resolved)}</td>
                <td className={styles.numCell}>{formatCount(item.pendingBacklog)}</td>
                <td className={styles.numCell}>{formatPct(item.approvalRatePct)}</td>
                <td className={styles.numCell}>{formatHoursDuration(item.medianResponseHours)}</td>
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
                <td className={styles.actionsCell}>
                  <Link
                    to={`/reports/${encodeURIComponent(item.id)}?periodType=${periodType}&period=${encodeURIComponent(period)}`}
                    className={buttonClasses({ variant: 'secondary', size: 'sm' })}
                  >
                    <span>Ver dashboard</span>
                    <ArrowRight size={13} aria-hidden="true" />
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
        <p className={styles.sectionSub}>No se registraron dictámenes cerrados en este período.</p>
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
                  <th className={styles.thRight}>Resueltas</th>
                  <th className={styles.thRight}>% Part.</th>
                  <th className={styles.thRight}>Formularios</th>
                  <th className={styles.thRight}>Mediana</th>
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
);
