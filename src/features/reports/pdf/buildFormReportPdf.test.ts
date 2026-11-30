import { describe, it, expect } from 'vitest';
import type { FormAnalyticalReport } from '../../../types/reports';
import {
  buildFormReportPdfBytes,
  buildFormReportPdfDocument,
} from './buildFormReportPdf';
import { generateFormReportPdfBlobLazy } from './reportPdfClient';

function buildVerboseReportFixture(overrides?: Partial<FormAnalyticalReport>): FormAnalyticalReport {
  return {
    schemaVersion: 1,
    generatedAt: '2026-11-29T18:30:00.000Z',
    form: {
      id: 'form-ruralidad-1',
      slug: 'solicitud-ruralidad',
      title: 'Solicitud de Constancia de Ruralidad',
      folderId: 'fld-solicitudes',
      folderName: 'solicitudes',
      allowedResolutionStates: ['VALID', 'INVALID'],
      totalHistoricalEntries: 420,
    },
    period: {
      type: 'month',
      value: '2026-11',
      label: 'Noviembre 2026',
      start: '2026-11-01T00:00:00.000Z',
      end: '2026-12-01T00:00:00.000Z',
      asOf: '2026-11-29T18:30:00.000Z',
      isClosed: false,
      previousValue: '2026-10',
      previousLabel: 'Octubre 2026',
    },
    kpis: {
      received: 142,
      receivedPrevious: 120,
      receivedDeltaPct: 18.3,
      resolved: 128,
      resolvedPrevious: 110,
      resolvedDeltaPct: 16.4,
      cohortResolved: 120,
      cohortPending: 22,
      pendingBacklogTotal: 27,
      pendingBacklogPrior: 5,
      resolutionRatePct: 84.5,
      approvalRatePct: 87.5,
      byResolutionStatus: [
        { status: 'VALID', count: 112, pct: 87.5 },
        { status: 'INVALID', count: 16, pct: 12.5 },
      ],
      byCohortStatus: [
        { status: 'NEW', count: 22, pct: 15.5 },
        { status: 'VALID', count: 105, pct: 73.9 },
        { status: 'INVALID', count: 15, pct: 10.6 },
      ],
      avgResponseHours: 19.4,
      medianResponseHours: 9.5,
      p90ResponseHours: 54.2,
      maxResponseHours: 144,
      avgResponseHoursPrevious: 24.1,
      activeAnalystsCount: 12,
    },
    narrative: {
      headline: 'Noviembre 2026: 142 solicitudes recibidas (+18.3% frente a Octubre 2026) y 128 resueltas.',
      paragraphs: [
        'Durante Noviembre 2026, el formulario «Solicitud de Constancia de Ruralidad» registró 142 solicitudes nuevas, un incremento de 18.3% respecto a Octubre 2026 (120).',
        'La atención fue ejecutada por 12 colaboradores activos, destacando sgomez con 28 solicitudes resueltas (21.9% del total).',
        'En cuanto a procedencia (Entidad Federal), la mayor concentración provino de Miranda con 32 registros (22.5%).',
      ],
      highlights: [
        { tone: 'ok', text: 'Mayor productividad: sgomez (28 resueltas · 21.9%).' },
        { tone: 'info', text: 'Principal origen (Entidad Federal): Miranda (22.5%).' },
        { tone: 'warn', text: 'Atención: 5 solicitudes pendientes provienen de períodos anteriores.' },
      ],
    },
    timeline: {
      granularity: 'day',
      buckets: Array.from({ length: 30 }, (_, idx) => ({
        key: `2026-11-${String(idx + 1).padStart(2, '0')}`,
        label: String(idx + 1).padStart(2, '0'),
        received: (idx % 7) + 2,
        resolved: (idx % 6) + 2,
      })),
      peakReceivedBucket: { key: '2026-11-07', label: '07', count: 8 },
      peakResolvedBucket: { key: '2026-11-12', label: '12', count: 7 },
    },
    analysts: Array.from({ length: 12 }, (_, idx) => ({
      userId: `u-${idx + 1}`,
      username: idx === 0 ? 'sgomez' : `analista_${idx + 1}`,
      resolvedCount: Math.max(4, 28 - idx * 2),
      sharePct: Number((Math.max(4, 28 - idx * 2) / 1.28).toFixed(1)),
      byStatus: { VALID: Math.max(3, 25 - idx * 2), INVALID: 2 },
      approvalRatePct: 88.5,
      avgResponseHours: 14 + idx * 1.5,
      medianResponseHours: 8 + idx,
    })),
    slaDistribution: [
      { bucket: '<24h', label: 'Menos de 24 horas', count: 84, pct: 65.6 },
      { bucket: '1-3d', label: 'Entre 1 y 3 días', count: 28, pct: 21.9 },
      { bucket: '3-7d', label: 'Entre 3 y 7 días', count: 12, pct: 9.4 },
      { bucket: '>7d', label: 'Más de 7 días', count: 4, pct: 3.1 },
    ],
    stalePending: {
      totalPending: 27,
      oldestAgeHours: 360,
      items: Array.from({ length: 6 }, (_, idx) => ({
        id: `entry-stale-${idx + 1}`,
        createdAt: `2026-10-${String(15 + idx).padStart(2, '0')}T10:00:00.000Z`,
        ageHours: 360 - idx * 24,
        summary: `Solicitante ${idx + 1} · Miranda`,
        fromPriorPeriod: idx < 5,
      })),
    },
    originBreakdown: {
      fieldName: 'entidad_federal',
      label: 'Entidad Federal',
      universe: 'received',
      source: 'entry',
      kind: 'origin',
      totalCounted: 142,
      missingCount: 0,
      distinctValues: 18,
      items: [
        { value: 'Miranda', count: 32, pct: 22.5 },
        { value: 'Distrito Capital', count: 24, pct: 16.9 },
        { value: 'Lara', count: 18, pct: 12.7 },
        { value: 'Zulia', count: 14, pct: 9.9 },
        { value: 'Carabobo', count: 11, pct: 7.7 },
        { value: 'Aragua', count: 9, pct: 6.3 },
        { value: 'Anzoátegui', count: 8, pct: 5.6 },
        { value: 'Bolívar', count: 6, pct: 4.2 },
        { value: 'Mérida', count: 5, pct: 3.5 },
        { value: 'Táchira', count: 4, pct: 2.8 },
        { value: 'Otros (8 categorías)', count: 11, pct: 7.7 },
      ],
    },
    fieldBreakdowns: [
      {
        fieldName: 'es_rural',
        label: 'Es Rural',
        universe: 'resolved',
        source: 'array_resolution_item',
        parentArrayName: 'periodos',
        kind: 'boolean',
        totalCounted: 196,
        missingCount: 0,
        distinctValues: 2,
        items: [
          { value: 'Sí', count: 148, pct: 75.5 },
          { value: 'No', count: 48, pct: 24.5 },
        ],
      },
      {
        fieldName: 'censo',
        label: 'Censo',
        universe: 'resolved',
        source: 'array_resolution_item',
        parentArrayName: 'periodos',
        kind: 'options',
        totalCounted: 196,
        missingCount: 0,
        distinctValues: 2,
        items: [
          { value: '2011', count: 164, pct: 83.7 },
          { value: '2001', count: 32, pct: 16.3 },
        ],
      },
    ],
    numericSummaries: [
      {
        fieldName: 'poblacion',
        label: 'Población',
        universe: 'resolved',
        source: 'array_resolution_item',
        parentArrayName: 'periodos',
        count: 196,
        min: 120,
        max: 42500,
        avg: 1840.5,
        median: 980,
        sum: 360738,
      },
    ],
    arrayStats: [
      {
        fieldName: 'periodos',
        label: 'Períodos y Ubicaciones Geográficas',
        entriesWithItems: 142,
        totalItems: 224,
        avgItemsPerEntry: 1.6,
        maxItemsInEntry: 5,
      },
    ],
    ...overrides,
  };
}

describe('buildFormReportPdf (jsPDF + jspdf-autotable)', () => {
  it('genera un PDF vectorial válido multipágina para un reporte analítico verboso', () => {
    const report = buildVerboseReportFixture();
    const doc = buildFormReportPdfDocument(report, { generatedBy: 'admin_ine' });
    const bytes = buildFormReportPdfBytes(report, { generatedBy: 'admin_ine' });

    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    expect(bytes.byteLength).toBeGreaterThan(2500);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });

  it('tolera un período sin actividad ni desgloses sin lanzar errores', () => {
    const emptyReport = buildVerboseReportFixture({
      period: {
        type: 'year',
        value: '2025',
        label: 'Año 2025',
        start: '2025-01-01T00:00:00.000Z',
        end: '2026-01-01T00:00:00.000Z',
        asOf: '2026-01-01T00:00:00.000Z',
        isClosed: true,
        previousValue: '2024',
        previousLabel: 'Año 2024',
      },
      kpis: {
        received: 0,
        receivedPrevious: 0,
        receivedDeltaPct: null,
        resolved: 0,
        resolvedPrevious: 0,
        resolvedDeltaPct: null,
        cohortResolved: 0,
        cohortPending: 0,
        pendingBacklogTotal: 0,
        pendingBacklogPrior: 0,
        resolutionRatePct: null,
        approvalRatePct: null,
        byResolutionStatus: [],
        byCohortStatus: [],
        avgResponseHours: null,
        medianResponseHours: null,
        p90ResponseHours: null,
        maxResponseHours: null,
        avgResponseHoursPrevious: null,
        activeAnalystsCount: 0,
      },
      narrative: {
        headline: 'Sin actividad registrada en Año 2025.',
        paragraphs: ['No se registraron solicitudes en el período.'],
        highlights: [],
      },
      timeline: { granularity: 'month', buckets: [], peakReceivedBucket: null, peakResolvedBucket: null },
      analysts: [],
      slaDistribution: [
        { bucket: '<24h', label: 'Menos de 24 horas', count: 0, pct: 0 },
        { bucket: '1-3d', label: 'Entre 1 y 3 días', count: 0, pct: 0 },
        { bucket: '3-7d', label: 'Entre 3 y 7 días', count: 0, pct: 0 },
        { bucket: '>7d', label: 'Más de 7 días', count: 0, pct: 0 },
      ],
      stalePending: { totalPending: 0, oldestAgeHours: null, items: [] },
      originBreakdown: null,
      fieldBreakdowns: [],
      numericSummaries: [],
      arrayStats: [],
    });

    const doc = buildFormReportPdfDocument(emptyReport, { generatedBy: 'jefe' });
    const bytes = buildFormReportPdfBytes(emptyReport, { generatedBy: 'jefe' });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('expone carga diferida mediante generateFormReportPdfBlobLazy devolviendo Blob PDF', async () => {
    const report = buildVerboseReportFixture();
    const blob = await generateFormReportPdfBlobLazy(report, { generatedBy: 'manager1' });

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBeGreaterThan(2000);
  });
});
