import React from 'react';
import { formatCount, formatPct } from './reportFormatters';
import styles from './ReportsCharts.module.css';

export interface HorizontalBarItem {
  key: string;
  label: string;
  value: number;
  pct?: number;
  secondaryValue?: number;
  tone?: 'accent' | 'ok' | 'warn';
}

export interface ReportHorizontalBarsProps {
  items: HorizontalBarItem[];
  /** Si se indica `stacked`, `value` representa el total y `secondaryValue` la fracción inválida/secundaria. */
  stacked?: boolean;
  maxItems?: number;
}

/**
 * Gráfica limpia de barras horizontales (simples o apiladas por dictamen) con `tabular-nums`.
 */
export const ReportHorizontalBars: React.FC<ReportHorizontalBarsProps> = ({
  items,
  stacked = false,
  maxItems = 12,
}) => {
  const visible = items.slice(0, maxItems);
  if (visible.length === 0) return null;

  const maxVal = Math.max(...visible.map((i) => i.value), 1);

  return (
    <div className={styles.barsList}>
      {visible.map((item) => {
        const totalWidthPct = Math.max(2, Math.min(100, (item.value / maxVal) * 100));
        const secVal = stacked ? Math.min(item.value, item.secondaryValue ?? 0) : 0;
        const primaryRatio = item.value > 0 ? (item.value - secVal) / item.value : 1;
        const primaryWidthPct = totalWidthPct * primaryRatio;
        const secondaryWidthPct = totalWidthPct * (1 - primaryRatio);

        const toneClass =
          item.tone === 'ok'
            ? styles.barSegOk
            : item.tone === 'warn'
              ? styles.barSegWarn
              : styles.barSegAccent;

        return (
          <div key={item.key} className={styles.barRow}>
            <div className={styles.barRowHead}>
              <span className={styles.barLabel} title={item.label}>
                {item.label}
              </span>
              <span className={styles.barMetric}>
                {formatCount(item.value)}
                {item.pct !== undefined ? ` · ${formatPct(item.pct)}` : ''}
              </span>
            </div>
            <div className={styles.barTrack} aria-hidden="true">
              {stacked ? (
                <>
                  {primaryWidthPct > 0 ? (
                    <div className={styles.barSegOk} style={{ width: `${primaryWidthPct}%` }} />
                  ) : null}
                  {secondaryWidthPct > 0 ? (
                    <div
                      className={styles.barSegDanger}
                      style={{ width: `${secondaryWidthPct}%` }}
                    />
                  ) : null}
                </>
              ) : (
                <div className={toneClass} style={{ width: `${totalWidthPct}%` }} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
