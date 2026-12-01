import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { App } from './App';
import { storageService } from './services/storageService';
import { healthService } from './services/healthService';
import { authService } from './services/authService';
import { foldersService } from './services/foldersService';
import { notificationsService } from './services/notificationsService';
import * as notificationsStream from './services/notificationsStream';

describe('App Root Integration (BrowserRouter basename=/boveda + AuthGuard + 404)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    storageService.resetCache();
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/boveda/');

    vi.spyOn(healthService, 'checkHealth').mockResolvedValue({
      status: 'ok',
      db: 'up',
      storage: 'writable',
      timestamp: '2026-11-30T00:00:00Z',
      latencyMs: 12,
    });
    vi.spyOn(foldersService, 'fetchFolderTree').mockResolvedValue([]);
    vi.spyOn(notificationsService, 'fetchUnreadCount').mockResolvedValue(0);
    vi.spyOn(notificationsStream, 'connectNotificationsStream').mockReturnValue({
      disconnect: vi.fn(),
    });
  });

  it('redirige a /boveda/login cuando no hay sesión autenticada (incluso entrando sin barra final /boveda)', async () => {
    window.history.pushState({}, '', '/boveda');
    render(<App />);

    expect(await screen.findByTestId('login-page')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/boveda/login');
    expect(screen.getByRole('heading', { name: /Iniciar sesión/i })).toBeInTheDocument();
    expect(screen.queryByText(/Administrador Maestro/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Demo/i)).not.toBeInTheDocument();
  });

  it('monta el AppShell y el Explorador raíz bajo /boveda/ cuando existe sesión válida', async () => {
    storageService.saveSession({
      token: 'jwt-real-admin',
      user: { id: 'adm-1', username: 'admin', role: 'ADMIN', isActive: true },
    });
    vi.spyOn(authService, 'getMe').mockResolvedValue({
      user: { id: 'adm-1', username: 'admin', role: 'ADMIN', isActive: true },
    });
    vi.spyOn(foldersService, 'fetchFolderTree').mockResolvedValue([
      {
        id: 'fld-shared',
        name: 'shared',
        type: 'container',
        parentId: null,
        isSystem: true,
        itemCount: 2,
        createdAt: '2026-11-30T00:00:00Z',
      },
    ]);

    render(<App />);

    expect(await screen.findByTestId('app-shell')).toBeInTheDocument();
    expect(await screen.findByTestId('explorer-page')).toBeInTheDocument();
    expect(await screen.findByText('shared')).toBeInTheDocument();
    expect(screen.getByText('SISTEMA')).toBeInTheDocument();
  });

  it('muestra la página explícita 404 en rutas desconocidas bajo /boveda/* con sesión activa', async () => {
    window.history.pushState({}, '', '/boveda/ruta-que-no-existe');
    storageService.saveSession({
      token: 'jwt-real-admin',
      user: { id: 'adm-1', username: 'admin', role: 'ADMIN', isActive: true },
    });
    vi.spyOn(authService, 'getMe').mockResolvedValue({
      user: { id: 'adm-1', username: 'admin', role: 'ADMIN', isActive: true },
    });

    render(<App />);

    expect(await screen.findByTestId('not-found-page')).toBeInTheDocument();
    expect(screen.getByText(/Página no encontrada/i)).toBeInTheDocument();
  });
});
