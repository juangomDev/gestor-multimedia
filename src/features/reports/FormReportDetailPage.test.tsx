import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AppProviders } from '../../App';
import { createAppQueryClient } from '../../queries/queryClient';
import { authService } from '../../services/authService';
import { formsService } from '../../services/formsService';
import { formsReportsService } from '../../services/formsReportsService';
import { storageService } from '../../services/storageService';
import type { FormAnalyticalReport } from '../../types/reports';
import * as reportPdfClient from './pdf/reportPdfClient';
import { FormReportDetailPage } from './FormReportDetailPage';

const DETAIL_REPORT_FIXTURE: FormAnalyticalReport = {
  schemaVersion: 1,
  generatedAt: '2026-11-29T18:00:00.000Z',
  form: {
    id: 'form-ruralidad',
    slug: 'solicitud-ruralidad',
    title: 'Solicitud de Constancia de Ruralidad',
    folderId: 'fld-1',
    folderName: 'solicitudes',
    allowedResolutionStates: ['VALID', 'INVALID'],
    totalHistoricalEntries: 310,
  },
  period: {
    type: 'month',
    value: '2026-10',
    label: 'Octubre 2026',
    start: '2026-10-01T00:00:00.000Z',
    end: '2026-11-01T00:00:00.000Z',
    asOf: '2026-11-01T00:00:00.000Z',
    isClosed: true,
    previousValue: '2026-09',
    previousLabel: 'Septiembre 2026',
  },
  kpis: {
    received: 95,
    receivedPrevious: 80,
    receivedDeltaPct: 18.8,
    resolved: 88,
    resolvedPrevious: 75,
    resolvedDeltaPct: 17.3,
    cohortResolved: 84,
    cohortPending: 11,
    pendingBacklogTotal: 14,
    pendingBacklogPrior: 3,
    resolutionRatePct: 88.4,
    approvalRatePct: 86.4,
    byResolutionStatus: [
      { status: 'VALID', count: 76, pct: 86.4 },
      { status: 'INVALID', count: 12, pct: 13.6 },
    ],
    byCohortStatus: [
      { status: 'NEW', count: 11, pct: 11.6 },
      { status: 'VALID', count: 73, pct: 76.8 },
      { status: 'INVALID', count: 11, pct: 11.6 },
    ],
    avgResponseHours: 16.5,
    medianResponseHours: 9.2,
    p90ResponseHours: 48,
    maxResponseHours: 96,
    avgResponseHoursPrevious: 20,
    activeAnalystsCount: 2,
  },
  narrative: {
    headline: 'Octubre 2026: 95 solicitudes recibidas (+18.8% frente a Septiembre 2026) y 88 resueltas.',
    paragraphs: ['Resumen narrativo completo del mes de octubre.'],
    highlights: [
      { tone: 'ok', text: 'Mayor productividad: sgomez (50 resueltas · 56.8%).' },
      { tone: 'warn', text: 'Atención: 3 solicitudes pendientes provienen de períodos anteriores.' },
    ],
  },
  timeline: {
    granularity: 'day',
    buckets: [
      { key: '2026-10-01', label: '01', received: 5, resolved: 4 },
      { key: '2026-10-02', label: '02', received: 8, resolved: 6 },
    ],
    peakReceivedBucket: { key: '2026-10-02', label: '02', count: 8 },
    peakResolvedBucket: { key: '2026-10-02', label: '02', count: 6 },
  },
  analysts: [
    {
      userId: 'u-1',
      username: 'sgomez',
      resolvedCount: 50,
      sharePct: 56.8,
      byStatus: { VALID: 44, INVALID: 6 },
      approvalRatePct: 88,
      avgResponseHours: 14,
      medianResponseHours: 8,
    },
    {
      userId: 'u-2',
      username: 'mlopez',
      resolvedCount: 38,
      sharePct: 43.2,
      byStatus: { VALID: 32, INVALID: 6 },
      approvalRatePct: 84.2,
      avgResponseHours: 19,
      medianResponseHours: 11,
    },
  ],
  slaDistribution: [
    { bucket: '<24h', label: 'Menos de 24 horas', count: 62, pct: 70.5 },
    { bucket: '1-3d', label: 'Entre 1 y 3 días', count: 18, pct: 20.5 },
    { bucket: '3-7d', label: 'Entre 3 y 7 días', count: 8, pct: 9.1 },
    { bucket: '>7d', label: 'Más de 7 días', count: 0, pct: 0 },
  ],
  stalePending: {
    totalPending: 14,
    oldestAgeHours: 312,
    items: [
      {
        id: 'ent-old-1',
        createdAt: '2026-09-20T10:00:00.000Z',
        ageHours: 312,
        summary: 'Carlos Perez · Miranda',
        fromPriorPeriod: true,
      },
    ],
  },
  originBreakdown: {
    fieldName: 'entidad_federal',
    label: 'Entidad Federal',
    universe: 'received',
    source: 'entry',
    kind: 'origin',
    totalCounted: 95,
    missingCount: 0,
    distinctValues: 4,
    items: [
      { value: 'Miranda', count: 40, pct: 42.1 },
      { value: 'Lara', count: 25, pct: 26.3 },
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
      totalCounted: 120,
      missingCount: 0,
      distinctValues: 2,
      items: [
        { value: 'Sí', count: 90, pct: 75 },
        { value: 'No', count: 30, pct: 25 },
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
      count: 120,
      min: 150,
      max: 18000,
      avg: 1620,
      median: 940,
      sum: 194400,
    },
  ],
  arrayStats: [
    {
      fieldName: 'periodos',
      label: 'Períodos y Ubicaciones Geográficas',
      entriesWithItems: 95,
      totalItems: 148,
      avgItemsPerEntry: 1.6,
      maxItemsInEntry: 4,
    },
  ],
};

function renderDetail(initialPath = '/reports/form-ruralidad?periodType=month&period=2026-10') {
  const user = { id: 'u-admin', username: 'admin', role: 'ADMIN' as const, isActive: true };
  storageService.saveSession({ token: 'jwt-admin', user });
  vi.spyOn(authService, 'getMe').mockResolvedValue({ user });
  vi.spyOn(formsService, 'listForms').mockResolvedValue([
    {
      id: 'form-ruralidad',
      slug: 'solicitud-ruralidad',
      title: 'Solicitud de Constancia de Ruralidad',
      entryFieldsSchema: [],
      resolutionFieldsSchema: [],
      allowedResolutionStates: ['VALID', 'INVALID'],
      createdAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'form-ti',
      slug: 'soporte-ti',
      title: 'Mesa de Ayuda TI',
      entryFieldsSchema: [],
      resolutionFieldsSchema: [],
      allowedResolutionStates: ['VALID', 'INVALID'],
      createdAt: '2026-01-01T00:00:00Z',
    },
  ]);

  const queryClient = createAppQueryClient();
  return render(
    <AppProviders queryClient={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/reports/:formId" element={<FormReportDetailPage />} />
          <Route path="/reports" element={<div>Consolidado</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe('FormReportDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renderiza narrativa, KPIs, foto al cierre, evolución, analistas, origen, rezagos y desglose de campos con base', async () => {
    vi.spyOn(formsReportsService, 'getFormReport').mockResolvedValue(DETAIL_REPORT_FIXTURE);

    renderDetail();

    expect(
      await screen.findByText(/Octubre 2026: 95 solicitudes recibidas/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('report-mode-badge')).toHaveTextContent(/Foto al cierre/i);
    expect(screen.getByTestId('report-timeline-chart')).toBeInTheDocument();
    expect(screen.getByTestId('analysts-table')).toHaveTextContent('sgomez');
    expect(screen.getByTestId('analysts-table')).toHaveTextContent('mlopez');
    expect(screen.getByTestId('origin-breakdown-card')).toHaveTextContent('Miranda');
    expect(screen.getByTestId('stale-pending-card')).toHaveTextContent('Carlos Perez · Miranda');
    expect(screen.getByTestId('field-breakdowns-section')).toHaveTextContent('Es Rural');
    expect(screen.getByTestId('field-breakdowns-section')).toHaveTextContent(/Base:.*resueltas/i);
  });

  it('abre vista previa PDF en modal revocando ObjectURL al cerrar y permite descarga directa', async () => {
    vi.spyOn(formsReportsService, 'getFormReport').mockResolvedValue(DETAIL_REPORT_FIXTURE);
    const fakeBlob = new Blob(['%PDF-1.3'], { type: 'application/pdf' });
    vi.spyOn(reportPdfClient, 'generateFormReportPdfBlobLazy').mockResolvedValue(fakeBlob);
    const downloadSpy = vi
      .spyOn(reportPdfClient, 'downloadFormReportPdfLazy')
      .mockResolvedValue('Reporte_solicitud-ruralidad_2026-10.pdf');

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-report-pdf');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    renderDetail();
    await screen.findByText(/Octubre 2026: 95 solicitudes recibidas/i);

    // Descarga directa
    fireEvent.click(screen.getByTestId('download-report-pdf-btn'));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        DETAIL_REPORT_FIXTURE,
        expect.objectContaining({ generatedBy: 'admin' })
      );
    });

    // Vista previa modal + limpieza ObjectURL al cerrar
    fireEvent.click(screen.getByTestId('preview-report-pdf-btn'));
    const iframe = await screen.findByTitle(/Vista previa del reporte PDF/i);
    expect(iframe).toHaveAttribute('src', 'blob:mock-report-pdf');
    expect(createUrlSpy).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => {
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-report-pdf');
    });
  });
});
