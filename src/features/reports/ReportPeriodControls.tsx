import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { ReportPeriodMeta, ReportPeriodType } from '../../types/reports';
import {
  buildSelectableYears,
  formatIsoDateEs,
  stepReportPeriod,
} from './reportFormatters';
import styles from './ReportsPages.module.css';

export interface ReportPeriodControlsProps {
  periodType: ReportPeriodType;
  period: string;
  periodMeta?: ReportPeriodMeta | null;
  onChangePeriodType: (nextType: ReportPeriodType) => void;
  onChangePeriod: (nextPeriod: string) => void;
  leftSlot?: React.ReactNode;
}

/**
 * Barra de control de corte temporal (`Mensual | Anual`), navegación ‹ ›
 * y estado temporal (`En tiempo real` para el período abierto vs. `Foto al cierre` para períodos cerrados).
 */
export const ReportPeriodControls: React.FC<ReportPeriodControlsProps> = ({
  periodType,
  period,
  periodMeta,
  onChangePeriodType,
  onChangePeriod,
  leftSlot,
}) => {
  const [fallbackYear] = useState(() => new Date().getUTCFullYear());
  const currentYear = parseInt(period.slice(0, 4), 10) || fallbackYear;
  const years = buildSelectableYears(currentYear);

  return (
    <div className={styles.controlsBar}>
      <div className={styles.controlsGroup}>
        {leftSlot}

        <div className={styles.segmented} role="group" aria-label="Tipo de período">
          <button
            type="button"
            className={`${styles.segmentBtn} ${
              periodType === 'month' ? styles.segmentBtnActive : ''
            }`}
            aria-pressed={periodType === 'month'}
            onClick={() => onChangePeriodType('month')}
          >
            Mensual
          </button>
          <button
            type="button"
            className={`${styles.segmentBtn} ${
              periodType === 'year' ? styles.segmentBtnActive : ''
            }`}
            aria-pressed={periodType === 'year'}
            onClick={() => onChangePeriodType('year')}
          >
            Anual
          </button>
        </div>

        <div className={styles.periodNav}>
          <Button
            variant="ghost"
            size="icon"
            icon={<ChevronLeft size={15} />}
            aria-label={periodType === 'month' ? 'Mes anterior' : 'Año anterior'}
            onClick={() => onChangePeriod(stepReportPeriod(periodType, period, -1))}
          />

          {periodType === 'month' ? (
            <input
              type="month"
              aria-label="Seleccionar mes del reporte"
              className={styles.periodInput}
              value={period}
              onChange={(e) => {
                if (e.target.value) onChangePeriod(e.target.value);
              }}
              data-testid="report-month-input"
            />
          ) : (
            <select
              aria-label="Seleccionar año del reporte"
              className={styles.periodInput}
              value={String(currentYear)}
              onChange={(e) => onChangePeriod(e.target.value)}
              data-testid="report-year-select"
            >
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <Button
            variant="ghost"
            size="icon"
            icon={<ChevronRight size={15} />}
            aria-label={periodType === 'month' ? 'Mes siguiente' : 'Año siguiente'}
            onClick={() => onChangePeriod(stepReportPeriod(periodType, period, 1))}
          />
        </div>
      </div>

      {periodMeta ? (
        <span
          className={`${styles.modePill} ${
            periodMeta.isClosed ? styles.modeClosed : styles.modeLive
          }`}
          data-testid="report-mode-badge"
          title={
            periodMeta.isClosed
              ? 'Período cerrado: los datos reflejan la foto exacta al cierre y no cambian con resoluciones posteriores.'
              : 'Período en curso: el dashboard se actualiza en vivo vía SSE y refresco automático.'
          }
        >
          {periodMeta.isClosed ? (
            <>
              <Lock size={12} aria-hidden="true" />
              <span>Foto al cierre · {formatIsoDateEs(periodMeta.asOf)}</span>
            </>
          ) : (
            <>
              <span className={styles.liveDot} aria-hidden="true" />
              <span>En tiempo real</span>
            </>
          )}
        </span>
      ) : null}
    </div>
  );
};
