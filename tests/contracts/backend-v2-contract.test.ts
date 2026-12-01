// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  parseHealthResponse,
  parseFolderSharesResponse,
  parseBulkResponse,
  parseChatAnswer,
  parseNotificationItem,
  parseDispatchResponse,
} from '../../src/core/contracts/v2Contracts';

interface InjectedResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
  json: <T = Record<string, unknown>>() => T;
}

interface BackendApp {
  inject: (opts: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    payload?: unknown;
  }) => Promise<InjectedResponse>;
  close: () => Promise<void>;
}

const BACKEND_DIST = path.resolve(process.cwd(), '..', 'monolith-backend', 'dist');

async function importBackendModule<T>(relPath: string): Promise<T> {
  const fullPath = path.join(BACKEND_DIST, relPath);
  return (await import(pathToFileURL(fullPath).href)) as T;
}

describe('Live 1:1 Contract Tests vs monolith-backend v2 (in-memory)', () => {
  let app: BackendApp;
  let tmpDir: string;
  let adminToken: string;

  beforeAll(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'boveda-contract-'));
    const { validateEnv } = await importBackendModule<{
      validateEnv: (overrides: Record<string, string>) => unknown;
    }>('core/config/env.js');
    const { createContainer } = await importBackendModule<{
      createContainer: (env: unknown) => { bootstrap: () => Promise<void> };
    }>('infrastructure/container/create-container.js');
    const { buildApp } = await importBackendModule<{
      buildApp: (container: unknown) => Promise<BackendApp & { ready: () => Promise<void> }>;
    }>('app.js');

    const env = validateEnv({
      NODE_ENV: 'test',
      DB_DRIVER: 'memory',
      STORAGE_DIR: tmpDir,
      ADMIN_USERNAME: 'admin',
      ADMIN_PASSWORD: 'AdminPassword123!',
    });
    const container = createContainer(env);
    await container.bootstrap();
    const fastify = await buildApp(container);
    await fastify.ready();
    app = fastify;

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { username: 'admin', password: 'AdminPassword123!' },
    });
    expect(loginRes.statusCode).toBe(200);
    adminToken = loginRes.json<{ token: string }>().token;
  });

  afterAll(async () => {
    if (app) await app.close();
    if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('GET /health cumple 1:1 con parseHealthResponse', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const parsed = parseHealthResponse(res.json());
    expect(parsed.status).toBe('ok');
    expect(parsed.database.status).toBe('connected');
    expect(typeof parsed.uptimeSeconds).toBe('number');
  });

  it('GET /docs/json expone OpenAPI 3.1 válido', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    const spec = res.json<{ openapi: string; paths: Record<string, unknown> }>();
    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths).length).toBeGreaterThan(40);
  });

  it('GET /api/v1/folders/:id/shares expone shares y aiManagerTarget (1:1 con ShareFolderDialog)', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/folders',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { name: 'Contrato Compartido', type: 'TABLE' },
    });
    expect(createRes.statusCode).toBe(201);
    const folderId = createRes.json<{ folder: { id: string } }>().folder.id;

    const sharesRes = await app.inject({
      method: 'GET',
      url: `/api/v1/folders/${folderId}/shares`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(sharesRes.statusCode).toBe(200);
    const parsed = parseFolderSharesResponse(sharesRes.json());
    expect(Array.isArray(parsed.shares)).toBe(true);
    expect(parsed.aiManagerTarget?.username).toBe('ai_manager');
  });

  it('POST /api/v1/images/bulk-delete cumple 1:1 con parseBulkResponse', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/images/bulk-delete',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { ids: ['00000000-0000-4000-8000-000000000001'] },
    });
    expect(res.statusCode).toBe(200);
    const parsed = parseBulkResponse(res.json(), 1, ['00000000-0000-4000-8000-000000000001']);
    expect(parsed.totalRequested).toBe(1);
    expect(parsed.processedCount).toBe(0);
  });

  it('Formularios + Notificaciones emiten FORM_ENTRY_NEW con formId/folderId y dispatch v2', async () => {
    const folderRes = await app.inject({
      method: 'POST',
      url: '/api/v1/folders',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { name: 'Contrato Formularios', type: 'TABLE' },
    });
    expect(folderRes.statusCode).toBe(201);
    const folderId = folderRes.json<{ folder: { id: string } }>().folder.id;

    const formRes = await app.inject({
      method: 'POST',
      url: '/api/v1/forms',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        title: 'Encuesta Contrato',
        slug: 'encuesta-contrato-v3',
        folderId,
        entryFieldsSchema: [{ name: 'municipio', type: 'string', required: true }],
        resolutionFieldsSchema: [{ name: 'observacion', type: 'string', required: false }],
      },
    });
    expect(formRes.statusCode).toBe(201);
    const formId = formRes.json<{ id: string }>().id;

    await app.inject({
      method: 'POST',
      url: `/api/v1/forms/${formId}/subscribe`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { notifyOnNewEntry: true, notifyOnResolution: true },
    });

    const submitRes = await app.inject({
      method: 'POST',
      url: '/api/v1/public/forms/encuesta-contrato-v3/entries',
      payload: { municipio: 'Chacao' },
    });
    expect(submitRes.statusCode).toBe(201);
    const entryId = submitRes.json<{ id?: string; entry?: { id: string } }>().id ??
      submitRes.json<{ entry: { id: string } }>().entry.id;

    await new Promise((r) => setTimeout(r, 30));

    const notifRes = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?page=1&limit=10',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(notifRes.statusCode).toBe(200);
    const notifBody = notifRes.json<{ notifications?: unknown[]; data?: unknown[] }>();
    const rawNotifs = notifBody.notifications ?? notifBody.data ?? [];
    const parsedNotifs = rawNotifs.map((raw) => parseNotificationItem(raw));
    const createdNotif = parsedNotifs.find((n) => n.resourceId === entryId);
    expect(createdNotif).toBeDefined();
    expect(createdNotif?.type).toBe('FORM_ENTRY_NEW');
    expect(createdNotif?.formId).toBe(formId);
    expect(createdNotif?.folderId).toBe(folderId);

    const resolveRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/forms/entries/${entryId}/resolve`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { status: 'VALID', resolutionPayload: { observacion: 'OK' } },
    });
    expect(resolveRes.statusCode).toBe(200);

    const dispatchRes = await app.inject({
      method: 'POST',
      url: `/api/v1/forms/entries/${entryId}/dispatch`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    // Sin webhookUrl configurado el backend responde 400 RFC 7807; si responde 200 cumple parseDispatchResponse.
    expect([200, 400]).toContain(dispatchRes.statusCode);
    if (dispatchRes.statusCode === 200) {
      const parsedDispatch = parseDispatchResponse(dispatchRes.json());
      expect(typeof parsedDispatch.dispatched).toBe('boolean');
    } else {
      const problem = dispatchRes.json<{ status?: number; detail?: string }>();
      expect(problem.status).toBe(400);
      expect(typeof problem.detail).toBe('string');
    }
  });

  it('POST /api/v1/chat/ask devuelve usedAi y acepta shortCode (1:1 con parseChatAnswer)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/chat/ask',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { question: '¿Cuántos registros hay?', shortCode: 'inexistente' },
    });
    expect(res.statusCode).toBe(200);
    const parsed = parseChatAnswer(res.json());
    expect(typeof parsed.answer).toBe('string');
    expect(typeof parsed.usedAi).toBe('boolean');
  });
});
