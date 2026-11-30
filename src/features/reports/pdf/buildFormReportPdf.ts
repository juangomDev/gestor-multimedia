import type { jsPDF } from 'jspdf';
import autoTableImport from 'jspdf-autotable';

const autoTable: typeof autoTableImport =
  typeof autoTableImport === 'function'
    ? autoTableImport
    : ((autoTableImport as unknown as { default: typeof autoTableImport }).default ??
        autoTableImport);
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
  drawHorizontalBarChart,
  drawKpiCardsRow,
  drawSectionHeading,
  drawTimelineBarChart,
  PDF_PALETTE,
  PdfFlowCursor,
  stampHeadersAndFooters,
  type ReportPdfLogoAsset,
} from './pdfPrimitives';

export interface BuildFormReportPdfOptions {
  generatedBy?: string;
  logo?: ReportPdfLogoAsset | null;
}

function getLastAutoTableY(doc: jsPDF, fallbackY: number): number {
  const tableState = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof tableState?.finalY === 'number' ? tableState.finalY : fallbackY;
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

  // 5. Productividad por colaborador/analista
  drawSectionHeading(
    cursor,
    'Productividad por colaborador / analista',
    report.analysts.length > 0
      ? `Base: ${formatCount(kpis.resolved)} solicitudes resueltas durante ${report.period.label}`
      : `No se registraron dictámenes cerrados durante ${report.period.label}`
  );

  if (report.analysts.length > 0) {
    drawHorizontalBarChart(
      cursor,
      report.analysts.map((a) => ({
        label: a.username,
        value: a.resolvedCount,
        valueText: formatCount(a.resolvedCount),
        pctText: formatPct(a.sharePct),
      })),
      { maxRows: 10, color: PDF_PALETTE.accent }
    );

    cursor.ensureSpace(70);
    autoTable(doc, {
      startY: cursor.y,
      margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
      head: [['Colaborador', 'Resueltas', '% Part.', 'Válidas', 'Descartadas', 'Tasa Aprob.', 'Prom.', 'Mediana']],
      body: report.analysts.map((a) => [
        a.username,
        formatCount(a.resolvedCount),
        formatPct(a.sharePct),
        formatCount(a.byStatus.VALID ?? 0),
        formatCount(a.byStatus.INVALID ?? 0),
        formatPct(a.approvalRatePct),
        formatHoursDuration(a.avgResponseHours),
        formatHoursDuration(a.medianResponseHours),
      ]),
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
      headStyles: {
        fillColor: [...PDF_PALETTE.accent],
        textColor: [...PDF_PALETTE.white],
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
    });
    cursor.y = getLastAutoTableY(doc, cursor.y) + 16;
  }

  // 6. Procedencia / De dónde vienen
  if (report.originBreakdown && report.originBreakdown.items.length > 0) {
    const orig = report.originBreakdown;
    drawSectionHeading(
      cursor,
      `Procedencia de solicitudes · ${orig.label}`,
      `Base: ${formatCount(orig.totalCounted)} solicitudes recibidas con dato · ${formatCount(orig.distinctValues)} valores distintos`
    );

    drawHorizontalBarChart(
      cursor,
      orig.items.map((item) => ({
        label: item.value,
        value: item.count,
        valueText: formatCount(item.count),
        pctText: formatPct(item.pct),
      })),
      { maxRows: 12, color: PDF_PALETTE.ok }
    );

    cursor.ensureSpace(64);
    autoTable(doc, {
      startY: cursor.y,
      margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
      head: [[orig.label, 'Cantidad', 'Participación']],
      body: orig.items.map((item) => [item.value, formatCount(item.count), formatPct(item.pct)]),
      styles: { font: 'helvetica', fontSize: 8.2, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
      headStyles: {
        fillColor: [...PDF_PALETTE.ok],
        textColor: [...PDF_PALETTE.white],
        fontStyle: 'bold',
      },
      alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
      },
    });
    cursor.y = getLastAutoTableY(doc, cursor.y) + 16;
  }

  // 7. Tiempos de atención (SLA) y pendientes rezagados
  const hasSlaData = report.slaDistribution.some((b) => b.count > 0);
  if (hasSlaData || report.stalePending.items.length > 0) {
    drawSectionHeading(
      cursor,
      'Tiempos de atención (SLA) y pendientes rezagados',
      `Promedio: ${formatHoursDuration(kpis.avgResponseHours)} · Mediana: ${formatHoursDuration(kpis.medianResponseHours)} · P90: ${formatHoursDuration(kpis.p90ResponseHours)} · Máximo: ${formatHoursDuration(kpis.maxResponseHours)}`
    );

    if (hasSlaData) {
      drawHorizontalBarChart(
        cursor,
        report.slaDistribution.map((b) => ({
          label: b.label,
          value: b.count,
          valueText: formatCount(b.count),
          pctText: formatPct(b.pct),
        })),
        { maxRows: 4, color: PDF_PALETTE.accent }
      );
    }

    if (report.stalePending.items.length > 0) {
      cursor.ensureSpace(70);
      autoTable(doc, {
        startY: cursor.y,
        margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
        head: [['Ingreso', 'Resumen de solicitud pendiente', 'Espera al corte', 'Origen']],
        body: report.stalePending.items.map((item) => [
          formatIsoDateEs(item.createdAt),
          item.summary,
          formatHoursDuration(item.ageHours),
          item.fromPriorPeriod ? 'Período anterior' : 'Período actual',
        ]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
        headStyles: {
          fillColor: [...PDF_PALETTE.warn],
          textColor: [...PDF_PALETTE.white],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: {
          2: { halign: 'right' },
        },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 16;
    }
  }

  // 8. Desglose automático de campos del formulario (entrada y dictamen)
  if (
    report.fieldBreakdowns.length > 0 ||
    report.arrayStats.length > 0 ||
    report.numericSummaries.length > 0
  ) {
    drawSectionHeading(
      cursor,
      'Desglose analítico de campos del formulario',
      'Perfilado automático según el esquema del formulario, diferenciando datos de solicitud (recibidas) y dictámenes (resueltas).'
    );

    if (report.arrayStats.length > 0) {
      cursor.ensureSpace(60);
      autoTable(doc, {
        startY: cursor.y,
        margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
        head: [['Bloque repetible (lista)', 'Solicitudes con ítems', 'Total de ítems', 'Promedio / solic.', 'Máximo']],
        body: report.arrayStats.map((st) => [
          st.label,
          formatCount(st.entriesWithItems),
          formatCount(st.totalItems),
          String(st.avgItemsPerEntry),
          formatCount(st.maxItemsInEntry),
        ]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
        headStyles: {
          fillColor: [...PDF_PALETTE.accent],
          textColor: [...PDF_PALETTE.white],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
        },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 14;
    }

    for (const section of report.fieldBreakdowns) {
      const baseLabel = section.universe === 'resolved' ? 'resueltas' : 'recibidas';
      const parentPrefix = section.parentArrayName ? `${section.parentArrayName} · ` : '';
      cursor.ensureSpace(78);

      doc.setFont('helvetica', 'bold').setFontSize(9.5);
      doc.setTextColor(...PDF_PALETTE.ink);
      doc.text(`${parentPrefix}${section.label}`, metrics.marginX, cursor.y + 8);

      doc.setFont('helvetica', 'normal').setFontSize(7.8);
      doc.setTextColor(...PDF_PALETTE.inkMuted);
      doc.text(
        `Base: ${formatCount(section.totalCounted)} (${baseLabel}) · ${formatCount(section.distinctValues)} categorías`,
        metrics.width - metrics.marginX,
        cursor.y + 8,
        { align: 'right' }
      );
      cursor.advance(14);

      autoTable(doc, {
        startY: cursor.y,
        margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
        head: [['Categoría', 'Cantidad', '%']],
        body: section.items.map((item) => [item.value, formatCount(item.count), formatPct(item.pct)]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4, textColor: [...PDF_PALETTE.ink] },
        headStyles: {
          fillColor:
            section.universe === 'resolved' ? [...PDF_PALETTE.ok] : [...PDF_PALETTE.accent],
          textColor: [...PDF_PALETTE.white],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
        },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 12;
    }

    if (report.numericSummaries.length > 0) {
      cursor.ensureSpace(64);
      autoTable(doc, {
        startY: cursor.y,
        margin: { left: metrics.marginX, right: metrics.marginX, top: metrics.marginTop, bottom: metrics.marginBottom },
        head: [['Campo numérico', 'Base', 'N', 'Mínimo', 'Promedio', 'Mediana', 'Máximo', 'Suma']],
        body: report.numericSummaries.map((n) => [
          n.parentArrayName ? `${n.parentArrayName} · ${n.label}` : n.label,
          n.universe === 'resolved' ? 'Resueltas' : 'Recibidas',
          formatCount(n.count),
          String(n.min),
          String(n.avg),
          String(n.median),
          String(n.max),
          String(n.sum),
        ]),
        styles: { font: 'helvetica', fontSize: 7.8, cellPadding: 4, textColor: [...PDF_PALETTE.ink] },
        headStyles: {
          fillColor: [...PDF_PALETTE.accent],
          textColor: [...PDF_PALETTE.white],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: {
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
          7: { halign: 'right' },
        },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 12;
    }
  }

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
