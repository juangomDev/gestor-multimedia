import React from 'react';
import { Badge } from '../../components/ui/Badge';
import type { FormAnalyticalReport } from '../../types/reports';
import { ReportHorizontalBars } from './ReportHorizontalBars';
import { formatCount } from './reportFormatters';
import styles from './ReportsSections.module.css';

export interface ReportFieldBreakdownsProps {
  report: FormAnalyticalReport;
}

/** Sección 6 del dashboard analítico: bloques repetibles, desgloses categóricos y métricas numéricas. */
export const ReportFieldBreakdowns: React.FC<ReportFieldBreakdownsProps> = ({ report }) => {
  if (
    report.fieldBreakdowns.length === 0 &&
    report.arrayStats.length === 0 &&
    report.numericSummaries.length === 0
  ) {
    return null;
  }

  return (
    <section className={styles.sectionCard} data-testid="field-breakdowns-section">
      <div className={styles.sectionHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Desglose analítico de campos del formulario</h2>
          <p className={styles.sectionSub}>
            Detectado automáticamente desde el esquema del formulario, indicando en cada bloque si
            la base corresponde a solicitudes recibidas o dictámenes resueltos.
          </p>
        </div>
      </div>

      {report.arrayStats.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Bloque repetible</th>
                <th className={styles.thRight}>Solicitudes</th>
                <th className={styles.thRight}>Total ítems</th>
                <th className={styles.thRight}>Promedio / solic.</th>
                <th className={styles.thRight}>Máximo</th>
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
              className={`${styles.sectionCard} ${styles.compactCard}`}
            >
              <div className={styles.sectionHeader}>
                <div>
                  <h3 className={`${styles.sectionTitle} ${styles.compactTitle}`}>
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
                <th className={styles.thRight}>N</th>
                <th className={styles.thRight}>Mín</th>
                <th className={styles.thRight}>Promedio</th>
                <th className={styles.thRight}>Mediana</th>
                <th className={styles.thRight}>Máx</th>
                <th className={styles.thRight}>Suma</th>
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
  );
};
