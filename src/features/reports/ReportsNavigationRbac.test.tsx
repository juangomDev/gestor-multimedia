import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AppProviders } from '../../App';
import { AppRoutes } from '../../router';
import { createAppQueryClient } from '../../queries/queryClient';
import { queryKeys } from '../../queries/queryKeys';
import { authService } from '../../services/authService';
import { foldersService } from '../../services/foldersService';
import { formsService } from '../../services/formsService';
import { formsReportsService } from '../../services/formsReportsService';
import { imagesService } from '../../services/imagesService';
import { notificationsService } from '../../services/notificationsService';
import * as notificationsStream from '../../services/notificationsStream';
import { storageService } from '../../services/storageService';
import { FormInboxPage } from '../forms/FormInboxPage';
import { useLiveNotifications } from '../notifications/useLiveNotifications';
import type { Role } from '../../types/auth';

function renderFullApp(role: Role, initialRoute: string) {
  const user = { id: `u-${role}`, username: role.toLowerCase(), role, isActive: true };
  storageService.saveSession({ token: `jwt-${role}`, user });
  vi.spyOn(authService, 'getMe').mockResolvedValue({ user });
  vi.spyOn(foldersService, 'fetchFolderTree').mockResolvedValue([]);
  vi.spyOn(imagesService, 'listImages').mockResolvedValue({
    items: [],
    meta: { total: 0, page: 1, limit: 50, totalPages: 1 },
  });
  vi.spyOn(notificationsService, 'fetchUnreadCount').mockResolvedValue(0);
  vi.spyOn(notificationsStream, 'connectNotificationsStream').mockReturnValue({
    disconnect: vi.fn(),
  });
  vi.spyOn(formsReportsService, 'getOverview').mockResolvedValue({
    generatedAt: '2026-11-29T18:00:00Z',
    period: {
      type: 'month',
      value: '2026-11',
      label: 'Noviembre 2026',
      start: '2026-11-01T00:00:00Z',
      end: '2026-12-01T00:00:00Z',
      asOf: '2026-11-29T18:00:00Z',
      isClosed: false,
      previousValue: '2026-10',
      previousLabel: 'Octubre 2026',
    },
    totals: {
      formsCount: 0,
      activeFormsCount: 0,
      received: 0,
      receivedPrevious: 0,
      receivedDeltaPct: null,
      resolved: 0,
      resolvedPrevious: 0,
      resolvedDeltaPct: null,
      pendingBacklog: 0,
      resolutionRatePct: null,
      medianResponseHours: null,
    },
    forms: [],
    analystsGlobal: [],
  });

  const queryClient = createAppQueryClient();
  return render(
    <AppProviders queryClient={queryClient}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProviders>
  );
}

describe('Integración de Reportes: Rutas RBAC, Sidebar, FormInboxHeader y SSE en vivo', () => {
  beforeEach(() => {
    localStorage.clear();
    storageService.resetCache();
    vi.restoreAllMocks();
  });

  it('bloquea /reports para COLLABORATOR y oculta el enlace Reportes en el Sidebar', async () => {
    renderFullApp('COLLABORATOR', '/reports');

    expect(await screen.findByTestId('explorer-page')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Reportes/i })).not.toBeInTheDocument();
  });

  it('permite /reports a MANAGER y muestra el enlace Reportes en el Sidebar', async () => {
    renderFullApp('MANAGER', '/reports');

    expect(
      await screen.findByTestId('forms-reports-overview-page', undefined, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reportes/i })).toBeInTheDocument();
  });

  it('muestra el botón Reporte en FormInboxHeader solo a ADMIN/MANAGER y propaga el mes seleccionado', async () => {
    const manager = { id: 'u-mgr', username: 'gerente', role: 'MANAGER' as const, isActive: true };
    storageService.saveSession({ token: 'jwt-mgr', user: manager });
    vi.spyOn(authService, 'getMe').mockResolvedValue({ user: manager });
    vi.spyOn(formsService, 'getForm').mockResolvedValue({
      id: 'form-99',
      slug: 'solicitud-ruralidad',
      title: 'Solicitud Ruralidad',
      folderId: 'fld-1',
      entryFieldsSchema: [],
      resolutionFieldsSchema: [],
      allowedResolutionStates: ['VALID', 'INVALID'],
      createdAt: '2026-11-01T00:00:00Z',
    });
    vi.spyOn(formsService, 'listEntries').mockResolvedValue({
      entries: [],
      total: 0,
      page: 1,
      limit: 50,
      totalPages: 1,
    });
    vi.spyOn(notificationsService, 'getFormSubscription').mockResolvedValue({
      subscribed: false,
      subscription: null,
    });

    const queryClient = createAppQueryClient();
    render(
      <AppProviders queryClient={queryClient}>
        <MemoryRouter initialEntries={['/folder/fld-1/forms/form-99']}>
          <Routes>
            <Route path="/folder/:folderId/forms/:formId" element={<FormInboxPage />} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    );

    const reportLink = await screen.findByTestId('form-open-report-link');
    expect(reportLink).toHaveAttribute('href', '/reports/form-99');

    fireEvent.change(screen.getByTestId('form-month-input'), { target: { value: '2026-10' } });
    expect(screen.getByTestId('form-open-report-link')).toHaveAttribute(
      'href',
      '/reports/form-99?periodType=month&period=2026-10'
    );
  });

  it('invalida la caché de reportes automáticamente al recibir eventos SSE de formularios', async () => {
    const user = { id: 'u-admin', username: 'admin', role: 'ADMIN' as const, isActive: true };
    storageService.saveSession({ token: 'jwt-admin', user });
    vi.spyOn(authService, 'getMe').mockResolvedValue({ user });

    let capturedOpts: notificationsStream.NotificationsStreamOptions | null = null;
    vi.spyOn(notificationsStream, 'connectNotificationsStream').mockImplementation((opts) => {
      capturedOpts = opts;
      return { disconnect: vi.fn() };
    });

    const queryClient = createAppQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    function LiveHarness() {
      useLiveNotifications();
      return null;
    }

    render(
      <AppProviders queryClient={queryClient}>
        <LiveHarness />
      </AppProviders>
    );

    await waitFor(() => expect(capturedOpts).not.toBeNull());

    act(() => {
      capturedOpts?.onNotification({
        id: 'ntf-form-1',
        type: 'FORM_ENTRY_RESOLVED',
        title: 'Dictamen sellado',
        message: 'Solicitud resuelta',
        resourceId: 'form-99',
        read: false,
        createdAt: '2026-11-29T18:05:00Z',
      });
    });

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.forms.reportsAll });
    });
  });
});
