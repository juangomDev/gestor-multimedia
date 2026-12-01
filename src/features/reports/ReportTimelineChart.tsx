import React, { useState } from 'react';
import type { TimelineBucket } from '../../types/reports';
import { formatCount } from './reportFormatters';
import styles from './ReportsCharts.module.css';

export interface ReportTimelineChartProps {
  buckets: TimelineBucket[];
  granularity: 'day' | 'month';
  peakReceivedBucket: { key: string; label: string; count: number } | null;
  peakResolvedBucket: { key: string; label: string; count: number } | null;
}

/**
 * Gráfica SVG vectorial nativa de evolución temporal (Recibidas vs. Resueltas),
 * adaptada 100% a los tokens de modo claro/oscuro sin dependencias pesadas de gráficos.
 */
export const ReportTimelineChart: React.FC<ReportTimelineChartProps> = ({
  buckets,
  granularity,
  peakReceivedBucket,
  peakResolvedBucket,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (buckets.length === 0) {
    return (
      <p className={styles.sectionSub} data-testid="report-timeline-empty">
        Sin datos temporales en este período.
      </p>
    );
  }

  const width = 760;
  const height = 210;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...buckets.map((b) => Math.max(b.received, b.resolved)), 1);
  const slotW = plotW / buckets.length;
  const pairGap = granularity === 'day' ? 2 : 4;
  const innerPad = granularity === 'day' ? 2.5 : 10;
  const barW = Math.max(3, (slotW - innerPad * 2 - pairGap) / 2);

  const activeBucket = hoveredIdx !== null ? buckets[hoveredIdx] : null;

  return (
    <div data-testid="report-timeline-chart">
      <div className={styles.sectionHeader} style={{ marginBottom: 8 }}>
        <div className={styles.legendRow}>
          <span className={styles.legendItem}>
            <span className={styles.legendSwatchRec} aria-hidden="true" />
            Recibidas
          </span>
          <span className={styles.legendItem}>
            <span className={styles.legendSwatchRes} aria-hidden="true" />
            Resueltas
          </span>
        </div>

        <span className={styles.kpiSub}>
          {activeBucket ? (
            <>
              <strong>{activeBucket.key}</strong>: {formatCount(activeBucket.received)} recibidas ·{' '}
              {formatCount(activeBucket.resolved)} resueltas
            </>
          ) : peakReceivedBucket ? (
            <>
              Pico ingreso: <strong>{peakReceivedBucket.label}</strong> (
              {formatCount(peakReceivedBucket.count)})
              {peakResolvedBucket ? (
                <>
                  {' · '}Pico resolución: <strong>{peakResolvedBucket.label}</strong> (
                  {formatCount(peakResolvedBucket.count)})
                </>
              ) : null}
            </>
          ) : (
            'Sin picos registrados'
          )}
        </span>
      </div>

      <div className={styles.chartWrap}>
        <svg
          className={styles.chartSvg}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={
            granularity === 'day'
              ? 'Evolución diaria de solicitudes recibidas y resueltas'
              : 'Evolución mensual de solicitudes recibidas y resueltas'
          }
        >
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--hairline)"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--ink-tertiary)"
                  fontFamily="var(--font-code)"
                >
                  {Math.round(maxVal * ratio)}
                </text>
              </g>
            );
          })}

          {buckets.map((bucket, idx) => {
            const slotX = padLeft + idx * slotW;
            const barStart = slotX + innerPad;
            const hRec = (bucket.received / maxVal) * plotH;
            const hRes = (bucket.resolved / maxVal) * plotH;
            const showLabel =
              granularity === 'month' ||
              idx === 0 ||
              idx === buckets.length - 1 ||
              (idx + 1) % 3 === 0;

            return (
              <g
                key={bucket.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={slotX}
                  y={padTop}
                  width={slotW}
                  height={plotH}
                  fill={hoveredIdx === idx ? 'var(--paper-hover)' : 'transparent'}
                />
                {hRec > 0 ? (
                  <rect
                    x={barStart}
                    y={padTop + plotH - hRec}
                    width={barW}
                    height={hRec}
                    rx="2"
                    fill="var(--accent-ink)"
                  >
                    <title>{`${bucket.key}: ${bucket.received} recibidas`}</title>
                  </rect>
                ) : null}
                {hRes > 0 ? (
                  <rect
                    x={barStart + barW + pairGap}
                    y={padTop + plotH - hRes}
                    width={barW}
                    height={hRes}
                    rx="2"
                    fill="var(--status-ok)"
                  >
                    <title>{`${bucket.key}: ${bucket.resolved} resueltas`}</title>
                  </rect>
                ) : null}
                {showLabel ? (
                  <text
                    x={slotX + slotW / 2}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--ink-tertiary)"
                    fontFamily="var(--font-code)"
                  >
                    {bucket.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
