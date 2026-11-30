import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AppProviders } from '../../App';
import { createAppQueryClient } from '../../queries/queryClient';
import { authService } from '../../services/authService';
import { formsReportsService } from '../../services/formsReportsService';
import { storageService } from '../../services/storageService';
import type { FormsReportsOverview } from '../../types/reports';
import { FormsReportsOverviewPage } from './FormsReportsOverviewPage';

const OVERVIEW_FIXTURE: FormsReportsOverview = {
  generatedAt: '2026-11-29T18:00:00.000Z',
  period: {
    type: 'month',
    value: '2026-11',
    label: 'Noviembre 2026',
    start: '2026-11-01T00:00:00.000Z',
    end: '2026-12-01T00:00:00.000Z',
    asOf: '2026-11-29T18:00:00.000Z',
    isClosed: false,
    previousValue: '2026-10',
    previousLabel: 'Octubre 2026',
  },
  totals: {
    formsCount: 2,
    activeFormsCount: 2,
    received: 150,
    receivedPrevious: 120,
    receivedDeltaPct: 25,
    resolved: 135,
    resolvedPrevious: 100,
    resolvedDeltaPct: 35,
    pendingBacklog: 15,
    resolutionRatePct: 90,
    medianResponseHours: 8.5,
  },
  forms: [
    {
      id: 'form-ruralidad',
      slug: 'solicitud-ruralidad',
      title: 'Solicitud de Constancia de Ruralidad',
      folderId: 'fld-1',
      folderName: 'solicitudes',
      received: 120,
      receivedDeltaPct: 20,
      resolved: 110,
      pendingBacklog: 10,
      approvalRatePct: 88.2,
      medianResponseHours: 9.2,
      byResolutionStatus: { VALID: 97, INVALID: 13 },
      topAnalyst: { username: 'sgomez', count: 42 },
      topOrigin: { fieldLabel: 'Entidad Federal', value: 'Miranda', count: 31 },
    },
    {
      id: 'form-ti',
      slug: 'soporte-ti',
      title: 'Mesa de Ayuda TI',
      folderId: 'fld-2',
      folderName: 'TI',
      received: 30,
      receivedDeltaPct: 50,
      resolved: 25,
      pendingBacklog: 5,
      approvalRatePct: 92,
      medianResponseHours: 4.1,
      byResolutionStatus: { VALID: 23, INVALID: 2 },
      topAnalyst: { username: 'mlopez', count: 15 },
      topOrigin: { fieldLabel: 'Sede', value: 'Torre Británica', count: 18 },
    },
  ],
  analystsGlobal: [
    {
      userId: 'u-1',
      username: 'sgomez',
      resolvedCount: 42,
      formsWorked: 2,
      sharePct: 31.1,
      medianResponseHours: 8.1,
    },
    {
      userId: 'u-2',
      username: 'mlopez',
      resolvedCount: 28,
      formsWorked: 1,
      sharePct: 20.7,
      medianResponseHours: 5.5,
    },
  ],
};

function renderOverview(initialPath = '/reports') {
  const user = { id: 'u-admin', username: 'admin', role: 'ADMIN' as const, isActive: true };
  storageService.saveSession({ token: 'jwt-admin', user });
  vi.spyOn(authService, 'getMe').mockResolvedValue({ user });
  const queryClient = createAppQueryClient();
  return render(
    <AppProviders queryClient={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/reports" element={<FormsReportsOverviewPage />} />
          <Route path="/reports/:formId" element={<div data-testid="detail-route">Detalle</div>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>
  );
}

describe('FormsReportsOverviewPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('muestra totales globales, comparativa de formularios, ranking global de analistas y estado en tiempo real', async () => {
    vi.spyOn(formsReportsService, 'getOverview').mockResolvedValue(OVERVIEW_FIXTURE);

    renderOverview();

    expect(await screen.findByText('Solicitud de Constancia de Ruralidad')).toBeInTheDocument();
    expect(screen.getByText('Mesa de Ayuda TI')).toBeInTheDocument();
    expect(screen.getByTestId('report-mode-badge')).toHaveTextContent('En tiempo real');
    expect(screen.getByTestId('overview-kpi-received')).toHaveTextContent('150');
    expect(screen.getByTestId('overview-kpi-resolved')).toHaveTextContent('135');
    expect(screen.getByText('Miranda')).toBeInTheDocument();
    expect(screen.getAllByText('sgomez').length).toBeGreaterThanOrEqual(1);
  });

  it('permite cambiar a modo Anual y navegar al dashboard de un formulario específico', async () => {
    const spy = vi.spyOn(formsReportsService, 'getOverview').mockResolvedValue(OVERVIEW_FIXTURE);

    renderOverview('/reports?periodType=month&period=2026-11');

    await screen.findByText('Solicitud de Constancia de Ruralidad');

    fireEvent.click(screen.getByRole('button', { name: 'Anual' }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(expect.objectContaining({ periodType: 'year', period: '2026' }));
    });

    const detailLinks = screen.getAllByRole('link', { name: /Ver dashboard/i });
    fireEvent.click(detailLinks[0]);
    expect(await screen.findByTestId('detail-route')).toBeInTheDocument();
  });
});
