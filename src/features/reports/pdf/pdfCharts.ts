import type { TimelineBucket } from '../../../types/reports';
import { PDF_PALETTE, type PdfFlowCursor } from './pdfPrimitives';

/** Dibuja una gráfica horizontal de barras vectoriales con etiquetas y porcentajes. */
export function drawHorizontalBarChart(
  cursor: PdfFlowCursor,
  rows: Array<{ label: string; value: number; valueText: string; pctText?: string }>,
  options?: {
    color?: readonly [number, number, number];
    maxRows?: number;
  }
): void {
  const items = rows.slice(0, options?.maxRows ?? 12);
  if (items.length === 0) return;

  const rowHeight = 18;
  const totalHeight = items.length * rowHeight + 12;
  cursor.ensureSpace(Math.min(totalHeight, 240));

  const { doc, metrics } = cursor;
  const maxVal = Math.max(...items.map((r) => r.value), 1);
  const labelWidth = 148;
  const valueColWidth = 76;
  const barX = metrics.marginX + labelWidth + 8;
  const barMaxWidth = metrics.contentWidth - labelWidth - valueColWidth - 16;
  const fillColor = options?.color ?? PDF_PALETTE.accent;

  items.forEach((row) => {
    cursor.ensureSpace(rowHeight + 4);
    const y = cursor.y;
    const cleanLabel = row.label.length > 26 ? `${row.label.slice(0, 23)}...` : row.label;

    doc.setFont('helvetica', 'normal').setFontSize(8.3);
    doc.setTextColor(...PDF_PALETTE.ink);
    doc.text(cleanLabel, metrics.marginX, y + 10);

    doc.setFillColor(...PDF_PALETTE.paperSoft);
    doc.roundedRect(barX, y + 3, barMaxWidth, 8.5, 3, 3, 'F');

    const w = Math.max(3, (row.value / maxVal) * barMaxWidth);
    doc.setFillColor(...fillColor);
    doc.roundedRect(barX, y + 3, w, 8.5, 3, 3, 'F');

    const metricLabel = row.pctText ? `${row.valueText} (${row.pctText})` : row.valueText;
    doc.setFont('helvetica', 'bold').setFontSize(8);
    doc.setTextColor(...PDF_PALETTE.inkSecondary);
    doc.text(metricLabel, metrics.marginX + metrics.contentWidth, y + 10, { align: 'right' });

    cursor.advance(rowHeight);
  });

  cursor.advance(6);
}

/** Dibuja una gráfica vectorial de barras agrupadas (Recibidas vs. Resueltas) por día o mes. */
export function drawTimelineBarChart(
  cursor: PdfFlowCursor,
  buckets: TimelineBucket[],
  granularity: 'day' | 'month'
): void {
  if (buckets.length === 0) return;

  const chartBoxHeight = 136;
  cursor.ensureSpace(chartBoxHeight + 16);

  const { doc, metrics } = cursor;
  const boxX = metrics.marginX;
  const boxY = cursor.y;
  const boxW = metrics.contentWidth;

  doc.setFillColor(...PDF_PALETTE.paperSoft);
  doc.setDrawColor(...PDF_PALETTE.border);
  doc.setLineWidth(0.5);
  doc.roundedRect(boxX, boxY, boxW, chartBoxHeight, 5, 5, 'FD');

  const legendY = boxY + 14;
  doc.setFillColor(...PDF_PALETTE.accent);
  doc.rect(boxX + boxW - 146, legendY - 6, 8, 8, 'F');
  doc.setFont('helvetica', 'normal').setFontSize(7.8);
  doc.setTextColor(...PDF_PALETTE.inkSecondary);
  doc.text('Recibidas', boxX + boxW - 134, legendY + 1);

  doc.setFillColor(...PDF_PALETTE.ok);
  doc.rect(boxX + boxW - 76, legendY - 6, 8, 8, 'F');
  doc.text('Resueltas', boxX + boxW - 64, legendY + 1);

  const plotLeft = boxX + 32;
  const plotRight = boxX + boxW - 14;
  const plotTop = boxY + 24;
  const plotBottom = boxY + chartBoxHeight - 24;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const maxVal = Math.max(...buckets.map((b) => Math.max(b.received, b.resolved)), 1);

  doc.setDrawColor(...PDF_PALETTE.border);
  doc.setLineWidth(0.4);
  doc.setFont('helvetica', 'normal').setFontSize(7);
  doc.setTextColor(...PDF_PALETTE.inkMuted);
  [0, 0.5, 1].forEach((ratio) => {
    const gy = plotBottom - ratio * plotH;
    doc.line(plotLeft, gy, plotRight, gy);
    doc.text(String(Math.round(maxVal * ratio)), plotLeft - 5, gy + 2.5, { align: 'right' });
  });

  const slotW = plotW / buckets.length;
  const pairGap = granularity === 'day' ? 1 : 2.5;
  const innerPad = granularity === 'day' ? 1.5 : 5;
  const barW = Math.max(1.8, (slotW - innerPad * 2 - pairGap) / 2);

  buckets.forEach((b, idx) => {
    const slotX = plotLeft + idx * slotW + innerPad;
    const hRec = (b.received / maxVal) * plotH;
    const hRes = (b.resolved / maxVal) * plotH;

    if (hRec > 0) {
      doc.setFillColor(...PDF_PALETTE.accent);
      doc.rect(slotX, plotBottom - hRec, barW, hRec, 'F');
    }
    if (hRes > 0) {
      doc.setFillColor(...PDF_PALETTE.ok);
      doc.rect(slotX + barW + pairGap, plotBottom - hRes, barW, hRes, 'F');
    }

    const showLabel =
      granularity === 'month' || idx === 0 || idx === buckets.length - 1 || (idx + 1) % 3 === 0;
    if (showLabel) {
      doc.setFont('helvetica', 'normal').setFontSize(6.8);
      doc.setTextColor(...PDF_PALETTE.inkSecondary);
      doc.text(b.label, plotLeft + idx * slotW + slotW / 2, plotBottom + 12, { align: 'center' });
    }
  });

  cursor.advance(chartBoxHeight + 12);
}
