import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiClient } from './apiClient';
import { formsReportsService } from './formsReportsService';

describe('formsReportsService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('consulta el consolidado global enviando periodType, period y timeout de 30s', async () => {
    const mockResponse = {
      generatedAt: '2026-11-29T18:00:00Z',
      period: {
        type: 'year',
        value: '2026',
        label: 'Año 2026',
        start: '2026-01-01T00:00:00Z',
        end: '2027-01-01T00:00:00Z',
        asOf: '2026-11-29T18:00:00Z',
        isClosed: false,
        previousValue: '2025',
        previousLabel: 'Año 2025',
      },
      totals: {
        formsCount: 2,
        activeFormsCount: 2,
        received: 120,
        receivedPrevious: 100,
        receivedDeltaPct: 20,
        resolved: 110,
        resolvedPrevious: 90,
        resolvedDeltaPct: 22.2,
        pendingBacklog: 10,
        resolutionRatePct: 91.7,
        medianResponseHours: 8,
      },
      forms: [],
      analystsGlobal: [],
    };

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue(mockResponse as any);

    const res = await formsReportsService.getOverview({ periodType: 'year', period: '2026' });

    expect(getSpy).toHaveBeenCalledWith(
      '/api/v1/forms/reports/overview?periodType=year&period=2026',
      { timeoutMs: 30_000 }
    );
    expect(res.totals.received).toBe(120);
  });

  it('consulta el reporte de un formulario codificando su id/slug y enviando timeout de 30s', async () => {
    const mockReport = { schemaVersion: 1, form: { id: 'f1', slug: 'mi form' } };
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue(mockReport as any);

    const res = await formsReportsService.getFormReport('mi form', {
      periodType: 'month',
      period: '2026-11',
    });

    expect(getSpy).toHaveBeenCalledWith(
      '/api/v1/forms/mi%20form/report?periodType=month&period=2026-11',
      { timeoutMs: 30_000 }
    );
    expect(res.schemaVersion).toBe(1);
  });

  it('omite querystring cuando no se pasan parámetros', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ totals: {} } as any);

    await formsReportsService.getOverview();

    expect(getSpy).toHaveBeenCalledWith('/api/v1/forms/reports/overview', { timeoutMs: 30_000 });
  });
});
