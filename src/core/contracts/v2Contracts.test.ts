import { describe, it, expect } from 'vitest';
import {
  parseHealthResponse,
  parseBulkResponse,
  normalizeColumnsMeta,
  parseDispatchResponse,
  parseChatAnswer,
  parseNotificationItem,
  parseFolderSharesResponse,
  parsePdfTextArtifact,
} from './v2Contracts';

describe('core/contracts/v2Contracts (Validación Zod 1:1 contra monolith-backend v2)', () => {
  it('parsea GET /health v2 con database como objeto { status, driver, latencyMs } y uptimeSeconds', () => {
    const parsed = parseHealthResponse({
      status: 'ok',
      uptimeSeconds: 3600,
      timestamp: '2026-11-30T00:00:00Z',
      database: { status: 'connected', driver: 'memory', latencyMs: 3 },
    });
    expect(parsed.status).toBe('ok');
    expect(parsed.database.status).toBe('connected');
    expect(parsed.database.driver).toBe('memory');
    expect(parsed.database.latencyMs).toBe(3);
    expect(parsed.uptimeSeconds).toBe(3600);
  });

  it('parsea respuestas bulk v2 ({ deletedCount } / { movedCount }) sin crashear', () => {
    const del = parseBulkResponse({ deletedCount: 4 }, 4);
    expect(del.processedCount).toBe(4);
    expect(del.failed).toEqual([]);

    const mov = parseBulkResponse({ movedCount: 3 }, 3);
    expect(mov.processedCount).toBe(3);
  });

  it('normaliza columnsMeta tanto en formato objeto v2 ({ label }) como string heredado', () => {
    const normalized = normalizeColumnsMeta({
      estado: { label: 'Entidad Federal' },
      poblacion: 'Habitantes totales',
      vacio: { label: '  ' },
    });
    expect(normalized).toEqual({
      estado: 'Entidad Federal',
      poblacion: 'Habitantes totales',
    });
  });

  it('parsea POST /forms/entries/:id/dispatch respetando dispatched: false y error', () => {
    const failed = parseDispatchResponse({
      dispatched: false,
      statusCode: 502,
      error: 'Bad Gateway',
    });
    expect(failed.dispatched).toBe(false);
    expect(failed.error).toBe('Bad Gateway');
    expect(failed.statusCode).toBe(502);
  });

  it('parsea respuestas de Chat RAG v2 con usedAi, source.name y source.pageNumber', () => {
    const chat = parseChatAnswer({
      answer: 'El presupuesto es 100.',
      foundInSystem: true,
      usedAi: true,
      cached: false,
      sources: [
        {
          type: 'PDF',
          id: 'pdf-1',
          name: 'Informe.pdf',
          shortCode: 'Pdf001',
          pageNumber: 4,
          excerpt: 'Extracto...',
        },
      ],
    });
    expect(chat.usedAi).toBe(true);
    expect(chat.sources[0].name).toBe('Informe.pdf');
    expect(chat.sources[0].pageNumber).toBe(4);
  });

  it('parsea notificaciones FORM_ENTRY_NEW y FORM_ENTRY_CREATED conservando formId y folderId', () => {
    const n1 = parseNotificationItem({
      id: 'n-1',
      type: 'FORM_ENTRY_NEW',
      title: 'Nueva solicitud',
      message: 'Detalle',
      read: false,
      resourceId: 'entry-1',
      formId: 'form-1',
      folderId: 'folder-1',
      createdAt: '2026-11-30T00:00:00Z',
    });
    expect(n1.type).toBe('FORM_ENTRY_NEW');
    expect(n1.formId).toBe('form-1');
    expect(n1.folderId).toBe('folder-1');

    const n2 = parseNotificationItem({
      id: 'n-2',
      type: 'FORM_ENTRY_CREATED',
      title: 'Histórica',
      message: 'Detalle',
      read: true,
      resourceId: 'entry-2',
      createdAt: '2026-11-30T00:00:00Z',
    });
    expect(n2.type).toBe('FORM_ENTRY_NEW');
  });

  it('parsea GET /folders/:id/shares con aiManagerTarget', () => {
    const res = parseFolderSharesResponse({
      shares: [],
      aiManagerTarget: { id: 'ai-1', username: 'ai_manager' },
    });
    expect(res.aiManagerTarget).toEqual({ id: 'ai-1', username: 'ai_manager' });
  });

  it('parsea PdfTextArtifact v2 con pageCount (y fallback totalPages)', () => {
    const pdf = parsePdfTextArtifact({
      shortCode: 'Pdf1',
      originalName: 'Doc.pdf',
      pageCount: 7,
      isScanned: false,
      pages: [{ pageNumber: 1, text: 'Hola mundo' }],
    });
    expect(pdf.pageCount).toBe(7);
    expect(pdf.totalPages).toBe(7);
  });
});
