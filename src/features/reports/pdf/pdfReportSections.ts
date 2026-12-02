import autoTableImport from 'jspdf-autotable';
import type { FormAnalyticalReport } from '../../../types/reports';

const autoTable: typeof autoTableImport =
  typeof autoTableImport === 'function'
    ? autoTableImport
    : ((autoTableImport as unknown as { default?: typeof autoTableImport; autoTable?: typeof autoTableImport }).default ??
        (autoTableImport as unknown as { autoTable?: typeof autoTableImport }).autoTable ??
        autoTableImport);
import {
  formatCount,
  formatHoursDuration,
  formatIsoDateEs,
  formatPct,
} from '../reportFormatters';
import {
  PDF_PALETTE,
  drawHorizontalBarChart,
  drawSectionHeading,
  type PdfFlowCursor,
} from './pdfPrimitives';

function getLastAutoTableY(doc: unknown, fallbackY: number): number {
  const last = (doc as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof last?.finalY === 'number' ? last.finalY : fallbackY;
}

/** Dibuja las secciones 5, 6, 7 y 8 del reporte PDF (Analistas, Origen, SLA y Desglose de campos). */
export function drawReportDetailSections(cursor: PdfFlowCursor, report: FormAnalyticalReport): void {
  const { doc, metrics } = cursor;
  const { kpis } = report;
  const margin = {
    left: metrics.marginX,
    right: metrics.marginX,
    top: metrics.marginTop,
    bottom: metrics.marginBottom,
  };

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
      margin,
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
      headStyles: { fillColor: [...PDF_PALETTE.accent], textColor: [...PDF_PALETTE.white], fontStyle: 'bold' },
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
      margin,
      head: [[orig.label, 'Cantidad', 'Participación']],
      body: orig.items.map((item) => [item.value, formatCount(item.count), formatPct(item.pct)]),
      styles: { font: 'helvetica', fontSize: 8.2, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
      headStyles: { fillColor: [...PDF_PALETTE.ok], textColor: [...PDF_PALETTE.white], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    });
    cursor.y = getLastAutoTableY(doc, cursor.y) + 16;
  }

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
        margin,
        head: [['Ingreso', 'Resumen de solicitud pendiente', 'Espera al corte', 'Origen']],
        body: report.stalePending.items.map((item) => [
          formatIsoDateEs(item.createdAt),
          item.summary,
          formatHoursDuration(item.ageHours),
          item.fromPriorPeriod ? 'Período anterior' : 'Período actual',
        ]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
        headStyles: { fillColor: [...PDF_PALETTE.warn], textColor: [...PDF_PALETTE.white], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: { 2: { halign: 'right' } },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 16;
    }
  }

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
        margin,
        head: [['Bloque repetible (lista)', 'Solicitudes con ítems', 'Total de ítems', 'Promedio / solic.', 'Máximo']],
        body: report.arrayStats.map((st) => [
          st.label,
          formatCount(st.entriesWithItems),
          formatCount(st.totalItems),
          String(st.avgItemsPerEntry),
          formatCount(st.maxItemsInEntry),
        ]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4.5, textColor: [...PDF_PALETTE.ink] },
        headStyles: { fillColor: [...PDF_PALETTE.accent], textColor: [...PDF_PALETTE.white], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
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
        margin,
        head: [['Categoría', 'Cantidad', '%']],
        body: section.items.map((item) => [item.value, formatCount(item.count), formatPct(item.pct)]),
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 4, textColor: [...PDF_PALETTE.ink] },
        headStyles: {
          fillColor: section.universe === 'resolved' ? [...PDF_PALETTE.ok] : [...PDF_PALETTE.accent],
          textColor: [...PDF_PALETTE.white],
          fontStyle: 'bold',
        },
        alternateRowStyles: { fillColor: [...PDF_PALETTE.paperSoft] },
        columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      });
      cursor.y = getLastAutoTableY(doc, cursor.y) + 12;
    }

    if (report.numericSummaries.length > 0) {
      cursor.ensureSpace(64);
      autoTable(doc, {
        startY: cursor.y,
        margin,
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
        headStyles: { fillColor: [...PDF_PALETTE.accent], textColor: [...PDF_PALETTE.white], fontStyle: 'bold' },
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
}
