import type { jsPDF } from 'jspdf';
import type { FormAnalyticalReport } from '../../../types/reports';
import {
  formatCount,
  formatDeltaPct,
  formatHoursDuration,
  formatIsoDateEs,
  formatIsoDateTimeEs,
  formatPct,
} from '../reportFormatters';
import {
  createReportLetterDoc,
  drawKpiCardsRow,
  drawSectionHeading,
  drawTimelineBarChart,
  PDF_PALETTE,
  PdfFlowCursor,
  stampHeadersAndFooters,
  type ReportPdfLogoAsset,
} from './pdfPrimitives';
import { drawReportDetailSections } from './pdfReportSections';

export interface BuildFormReportPdfOptions {
  generatedBy?: string;
  logo?: ReportPdfLogoAsset | null;
}

function drawCoverBanner(
  cursor: PdfFlowCursor,
  report: FormAnalyticalReport,
  generatedBy: string,
  logo?: ReportPdfLogoAsset | null
): void {
  const { doc, metrics } = cursor;
  const x = metrics.marginX;
  const y = 32;
  const h = 84;

  doc.setFillColor(...PDF_PALETTE.accent);
  doc.roundedRect(x, y, metrics.contentWidth, h, 6, 6, 'F');

  let textStartX = x + 16;
  if (logo) {
    try {
      doc.setFillColor(...PDF_PALETTE.white);
      doc.roundedRect(x + 14, y + 16, 48, 48, 4, 4, 'F');
      doc.addImage(logo.data, logo.format, x + 18, y + 20, 40, 40);
      textStartX = x + 74;
    } catch {
      // Fallback limpio a cabecera tipográfica si la imagen opcional falla
    }
  }

  doc.setFont('helvetica', 'bold').setFontSize(8);
  doc.setTextColor(214, 226, 245);
  const kindLabel =
    report.period.type === 'year'
      ? 'REPORTE ANALÍTICO ANUAL DE GESTIÓN'
      : 'REPORTE ANALÍTICO MENSUAL DE GESTIÓN';
  doc.text(kindLabel, textStartX, y + 20);

  doc.setFont('helvetica', 'bold').setFontSize(15.5);
  doc.setTextColor(...PDF_PALETTE.white);
  doc.text(report.form.title, textStartX, y + 40, {
    maxWidth: metrics.contentWidth - (textStartX - x) - 140,
  });

  doc.setFont('helvetica', 'normal').setFontSize(8.5);
  doc.setTextColor(225, 234, 248);
  const folderSuffix = report.form.folderName ? ` · Carpeta: ${report.form.folderName}` : '';
  const cutLabel = report.period.isClosed
    ? `Foto exacta al cierre del período (${formatIsoDateEs(report.period.asOf)})`
    : `Corte en curso al ${formatIsoDateTimeEs(report.period.asOf)}`;
  doc.text(`/${report.form.slug}${folderSuffix} · ${cutLabel}`, textStartX, y + 57, {
    maxWidth: metrics.contentWidth - (textStartX - x) - 16,
  });

  doc.setFont('helvetica', 'normal').setFontSize(7.8);
  doc.text(
    `Emitido por ${generatedBy} · Histórico total: ${formatCount(report.form.totalHistoricalEntries)} registros`,
    textStartX,
    y + 72
  );

  // Badge del período en esquina superior derecha
  const pillW = 122;
  const pillX = x + metrics.contentWidth - pillW - 14;
  doc.setFillColor(30, 56, 98);
  doc.roundedRect(pillX, y + 14, pillW, 28, 4, 4, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(10);
  doc.setTextColor(...PDF_PALETTE.white);
  doc.text(report.period.label, pillX + pillW / 2, y + 32, { align: 'center' });

  cursor.y = y + h + 16;
}

function drawNarrativeSection(cursor: PdfFlowCursor, report: FormAnalyticalReport): void {
  const { doc, metrics } = cursor;
  const x = metrics.marginX;
  const padX = 14;
  const innerW = metrics.contentWidth - padX * 2;

  doc.setFont('helvetica', 'bold').setFontSize(10.5);
  const headlineLines = doc.splitTextToSize(report.narrative.headline, innerW) as string[];

  doc.setFont('helvetica', 'normal').setFontSize(9);
  const paragraphBlocks = report.narrative.paragraphs.map(
    (p) => doc.splitTextToSize(p, innerW) as string[]
  );

  const highlightLines = report.narrative.highlights.map((h) => ({
    tone: h.tone,
    lines: doc.splitTextToSize(`• ${h.text}`, innerW - 8) as string[],
  }));

  const boxHeight =
    24 +
    headlineLines.length * 13 +
    paragraphBlocks.reduce((acc, lines) => acc + lines.length * 12 + 6, 0) +
    (highlightLines.length > 0
      ? 10 + highlightLines.reduce((acc, h) => acc + h.lines.length * 11 + 3, 0)
      : 0) +
    10;

  cursor.ensureSpace(Math.min(boxHeight + 10, 340));

  const startY = cursor.y;
  doc.setFillColor(...PDF_PALETTE.accentSoft);
  doc.setDrawColor(...PDF_PALETTE.border);
  doc.setLineWidth(0.6);
  doc.roundedRect(x, startY, metrics.contentWidth, boxHeight, 6, 6, 'FD');

  let innerY = startY + 16;
  doc.setFont('helvetica', 'bold').setFontSize(7.6);
  doc.setTextColor(...PDF_PALETTE.accent);
  doc.text('RESUMEN EJECUTIVO', x + padX, innerY);
  innerY += 14;

  doc.setFont('helvetica', 'bold').setFontSize(10.5);
  doc.setTextColor(...PDF_PALETTE.ink);
  doc.text(headlineLines, x + padX, innerY);
  innerY += headlineLines.length * 13 + 4;

  doc.setFont('helvetica', 'normal').setFontSize(9);
  doc.setTextColor(...PDF_PALETTE.inkSecondary);
  for (const lines of paragraphBlocks) {
    doc.text(lines, x + padX, innerY);
    innerY += lines.length * 12 + 6;
  }

  if (highlightLines.length > 0) {
    innerY += 4;
    for (const h of highlightLines) {
      const toneColor: readonly [number, number, number] =
        h.tone === 'ok'
          ? PDF_PALETTE.ok
          : h.tone === 'warn'
            ? PDF_PALETTE.warn
            : PDF_PALETTE.accent;
      doc.setFont('helvetica', 'bold').setFontSize(8.3);
      doc.setTextColor(toneColor[0], toneColor[1], toneColor[2]);
      doc.text(h.lines, x + padX + 4, innerY);
      innerY += h.lines.length * 11 + 3;
    }
  }

  cursor.y = startY + boxHeight + 14;
}

/**
 * Construye el documento `jsPDF` analítico multipágina completo (Solo Analítico)
 * a partir del JSON devuelto por `GET /api/v1/forms/:id/report`.
 */
export function buildFormReportPdfDocument(
  report: FormAnalyticalReport,
  options: BuildFormReportPdfOptions = {}
): jsPDF {
  const generatedBy = options.generatedBy?.trim() || 'Administrador';
  const { doc, metrics } = createReportLetterDoc();
  const cursor = new PdfFlowCursor(doc, metrics, 32);

  // 1. Cabecera ejecutiva
  drawCoverBanner(cursor, report, generatedBy, options.logo);

  // 2. Resumen ejecutivo narrativo
  drawNarrativeSection(cursor, report);

  // 3. Banda de 5 KPIs
  const { kpis } = report;
  drawKpiCardsRow(cursor, [
    {
      label: 'Recibidas',
      value: formatCount(kpis.received),
      subtext: `${formatDeltaPct(kpis.receivedDeltaPct)} vs. previo`,
      accentColor: PDF_PALETTE.accent,
    },
    {
      label: 'Resueltas',
      value: formatCount(kpis.resolved),
      subtext: `${formatDeltaPct(kpis.resolvedDeltaPct)} vs. previo`,
      accentColor: PDF_PALETTE.ok,
    },
    {
      label: 'Pendientes',
      value: formatCount(kpis.pendingBacklogTotal),
      subtext:
        kpis.pendingBacklogPrior > 0
          ? `${formatCount(kpis.pendingBacklogPrior)} de períodos previos`
          : 'Sin rezago previo',
      accentColor: kpis.pendingBacklogTotal > 0 ? PDF_PALETTE.warn : PDF_PALETTE.ok,
    },
    {
      label: 'Aprobación',
      value: formatPct(kpis.approvalRatePct),
      subtext: `Cohorte: ${formatPct(kpis.resolutionRatePct)}`,
      accentColor: PDF_PALETTE.ok,
    },
    {
      label: 'Tiempo Mediano',
      value: formatHoursDuration(kpis.medianResponseHours),
      subtext: `Prom: ${formatHoursDuration(kpis.avgResponseHours)} · P90: ${formatHoursDuration(kpis.p90ResponseHours)}`,
      accentColor: PDF_PALETTE.accent,
    },
  ]);

  // 4. Evolución temporal
  if (report.timeline.buckets.length > 0) {
    const peakParts: string[] = [];
    if (report.timeline.peakReceivedBucket) {
      peakParts.push(
        `Pico de ingreso: ${report.timeline.peakReceivedBucket.label} (${formatCount(report.timeline.peakReceivedBucket.count)})`
      );
    }
    if (report.timeline.peakResolvedBucket) {
      peakParts.push(
        `Pico de resolución: ${report.timeline.peakResolvedBucket.label} (${formatCount(report.timeline.peakResolvedBucket.count)})`
      );
    }
    drawSectionHeading(
      cursor,
      report.timeline.granularity === 'day'
        ? 'Evolución diaria del período'
        : 'Evolución mensual del año',
      peakParts.length > 0 ? peakParts.join(' · ') : 'Comparativa de solicitudes recibidas frente a resueltas'
    );
    drawTimelineBarChart(cursor, report.timeline.buckets, report.timeline.granularity);
  }

  drawReportDetailSections(cursor, report);

  stampHeadersAndFooters(doc, metrics, {
    formTitle: report.form.title,
    periodLabel: report.period.label,
    emittedAtLabel: formatIsoDateTimeEs(report.generatedAt),
    generatedBy,
  });

  return doc;
}

export function buildFormReportPdfBytes(
  report: FormAnalyticalReport,
  options: BuildFormReportPdfOptions = {}
): Uint8Array {
  const doc = buildFormReportPdfDocument(report, options);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function buildFormReportPdfBlob(
  report: FormAnalyticalReport,
  options: BuildFormReportPdfOptions = {}
): Blob {
  const bytes = buildFormReportPdfBytes(report, options);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
