import { jsPDF } from 'jspdf';
import type { TimelineBucket } from '../../../types/reports';

export interface ReportPdfPageMetrics {
  width: number;
  height: number;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  contentWidth: number;
}

export interface ReportPdfLogoAsset {
  data: string;
  format: 'PNG' | 'JPEG';
}

export const PDF_PALETTE = {
  ink: [22, 22, 20] as const,
  inkSecondary: [87, 85, 79] as const,
  inkMuted: [130, 126, 118] as const,
  accent: [43, 76, 126] as const,      // Índigo Tinta
  accentSoft: [236, 241, 248] as const,
  ok: [30, 122, 76] as const,         // Esmeralda
  okSoft: [232, 245, 238] as const,
  warn: [148, 85, 16] as const,       // Ámbar
  warnSoft: [252, 243, 232] as const,
  danger: [185, 56, 56] as const,     // Carmesí
  paperSoft: [247, 246, 243] as const,
  border: [222, 220, 214] as const,
  white: [255, 255, 255] as const,
};

export function createReportLetterDoc(): { doc: jsPDF; metrics: ReportPdfPageMetrics } {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const marginTop = 58;
  const marginBottom = 52;
  return {
    doc,
    metrics: {
      width,
      height,
      marginX,
      marginTop,
      marginBottom,
      contentWidth: width - marginX * 2,
    },
  };
}

export class PdfFlowCursor {
  public readonly doc: jsPDF;
  public readonly metrics: ReportPdfPageMetrics;
  public y: number;

  constructor(doc: jsPDF, metrics: ReportPdfPageMetrics, startY?: number) {
    this.doc = doc;
    this.metrics = metrics;
    this.y = startY ?? metrics.marginTop;
  }

  /** Garantiza espacio vertical suficiente; si no cabe, agrega una nueva página. */
  ensureSpace(requiredHeight: number): void {
    const maxY = this.metrics.height - this.metrics.marginBottom;
    if (this.y + requiredHeight > maxY) {
      this.doc.addPage();
      this.y = this.metrics.marginTop;
    }
  }

  advance(delta: number): void {
    this.y += delta;
  }
}

/** Dibuja el encabezado de sección editorial con barra vertical de acento (evita títulos huérfanos). */
export function drawSectionHeading(
  cursor: PdfFlowCursor,
  title: string,
  subtitle?: string,
  keepWithNext: number = 96
): void {
  const needed = (subtitle ? 44 : 30) + keepWithNext;
  cursor.ensureSpace(needed);

  const { doc, metrics } = cursor;
  const x = metrics.marginX;

  doc.setFillColor(...PDF_PALETTE.accent);
  doc.rect(x, cursor.y, 3.5, 14, 'F');

  doc.setFont('helvetica', 'bold').setFontSize(11.5);
  doc.setTextColor(...PDF_PALETTE.ink);
  doc.text(title, x + 10, cursor.y + 11);

  cursor.advance(18);
  if (subtitle) {
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    doc.setTextColor(...PDF_PALETTE.inkSecondary);
    const lines = doc.splitTextToSize(subtitle, metrics.contentWidth - 10) as string[];
    doc.text(lines, x + 10, cursor.y + 4);
    cursor.advance(lines.length * 11 + 6);
  } else {
    cursor.advance(4);
  }
}

/** Dibuja una fila de tarjetas KPI vectoriales uniformes. */
export function drawKpiCardsRow(
  cursor: PdfFlowCursor,
  cards: Array<{
    label: string;
    value: string;
    subtext: string;
    accentColor?: readonly [number, number, number];
  }>
): void {
  const cardHeight = 62;
  cursor.ensureSpace(cardHeight + 12);

  const { doc, metrics } = cursor;
  const gap = 8;
  const count = cards.length;
  const cardWidth = (metrics.contentWidth - gap * (count - 1)) / count;

  cards.forEach((card, idx) => {
    const x = metrics.marginX + idx * (cardWidth + gap);
    const y = cursor.y;
    const accent = card.accentColor ?? PDF_PALETTE.accent;

    doc.setFillColor(...PDF_PALETTE.paperSoft);
    doc.setDrawColor(...PDF_PALETTE.border);
    doc.setLineWidth(0.6);
    doc.roundedRect(x, y, cardWidth, cardHeight, 5, 5, 'FD');

    doc.setFillColor(...accent);
    doc.rect(x, y + 8, 2.5, cardHeight - 16, 'F');

    doc.setFont('helvetica', 'bold').setFontSize(7.2);
    doc.setTextColor(...PDF_PALETTE.inkSecondary);
    doc.text(card.label.toUpperCase(), x + 9, y + 16, { maxWidth: cardWidth - 14 });

    doc.setFont('helvetica', 'bold').setFontSize(15);
    doc.setTextColor(...PDF_PALETTE.ink);
    doc.text(card.value, x + 9, y + 37, { maxWidth: cardWidth - 14 });

    doc.setFont('helvetica', 'normal').setFontSize(7.4);
    doc.setTextColor(...PDF_PALETTE.inkMuted);
    doc.text(card.subtext, x + 9, y + 51, { maxWidth: cardWidth - 14 });
  });

  cursor.advance(cardHeight + 14);
}

/** Dibuja una gráfica vectorial de barras horizontales ordenadas con valores y porcentajes. */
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

    // Track
    doc.setFillColor(...PDF_PALETTE.paperSoft);
    doc.roundedRect(barX, y + 3, barMaxWidth, 8.5, 3, 3, 'F');

    // Fill
    const w = Math.max(3, (row.value / maxVal) * barMaxWidth);
    doc.setFillColor(...fillColor);
    doc.roundedRect(barX, y + 3, w, 8.5, 3, 3, 'F');

    // Value + %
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

  // Leyenda superior derecha
  const legendY = boxY + 14;
  doc.setFillColor(...PDF_PALETTE.accent);
  doc.rect(boxX + boxW - 146, legendY - 6, 8, 8, 'F');
  doc.setFont('helvetica', 'normal').setFontSize(7.8);
  doc.setTextColor(...PDF_PALETTE.inkSecondary);
  doc.text('Recibidas', boxX + boxW - 134, legendY + 1);

  doc.setFillColor(...PDF_PALETTE.ok);
  doc.rect(boxX + boxW - 76, legendY - 6, 8, 8, 'F');
  doc.text('Resueltas', boxX + boxW - 64, legendY + 1);

  // Área de ploteo
  const plotLeft = boxX + 32;
  const plotRight = boxX + boxW - 14;
  const plotTop = boxY + 24;
  const plotBottom = boxY + chartBoxHeight - 24;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const maxVal = Math.max(
    ...buckets.map((b) => Math.max(b.received, b.resolved)),
    1
  );

  // Líneas horizontales guía (0%, 50%, 100%)
  doc.setDrawColor(...PDF_PALETTE.border);
  doc.setLineWidth(0.4);
  doc.setFont('helvetica', 'normal').setFontSize(7);
  doc.setTextColor(...PDF_PALETTE.inkMuted);
  [0, 0.5, 1].forEach((ratio) => {
    const gy = plotBottom - ratio * plotH;
    doc.line(plotLeft, gy, plotRight, gy);
    const valText = String(Math.round(maxVal * ratio));
    doc.text(valText, plotLeft - 5, gy + 2.5, { align: 'right' });
  });

  // Barras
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

/** Estampa encabezado discreto (páginas 2+) y pie uniforme (`Página X de Y`) en todo el documento. */
export function stampHeadersAndFooters(
  doc: jsPDF,
  metrics: ReportPdfPageMetrics,
  meta: {
    formTitle: string;
    periodLabel: string;
    emittedAtLabel: string;
    generatedBy: string;
  }
): void {
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    if (page > 1) {
      doc.setFont('helvetica', 'bold').setFontSize(8);
      doc.setTextColor(...PDF_PALETTE.inkSecondary);
      doc.text(meta.formTitle, metrics.marginX, 28, { maxWidth: metrics.contentWidth * 0.65 });

      doc.setFont('helvetica', 'normal').setFontSize(8);
      doc.setTextColor(...PDF_PALETTE.inkMuted);
      doc.text(
        `Reporte Analítico · ${meta.periodLabel}`,
        metrics.width - metrics.marginX,
        28,
        { align: 'right' }
      );

      doc.setDrawColor(...PDF_PALETTE.border);
      doc.setLineWidth(0.5);
      doc.line(metrics.marginX, 36, metrics.width - metrics.marginX, 36);
    }

    const footerY = metrics.height - 26;
    doc.setDrawColor(...PDF_PALETTE.border);
    doc.setLineWidth(0.5);
    doc.line(metrics.marginX, footerY - 12, metrics.width - metrics.marginX, footerY - 12);

    doc.setFont('helvetica', 'normal').setFontSize(7.5);
    doc.setTextColor(...PDF_PALETTE.inkMuted);
    doc.text(
      `Emitido el ${meta.emittedAtLabel} · Generado por ${meta.generatedBy}`,
      metrics.marginX,
      footerY
    );
    doc.text(
      `Página ${page} de ${totalPages}`,
      metrics.width - metrics.marginX,
      footerY,
      { align: 'right' }
    );
  }
}
