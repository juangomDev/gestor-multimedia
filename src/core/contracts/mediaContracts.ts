import { z } from 'zod';
import { parseContract } from '../http/zodParse';

const healthDatabaseSchema = z.object({
  status: z.enum(['connected', 'disconnected']),
  driver: z.enum(['prisma', 'memory']),
  latencyMs: z.number(),
});

const rawHealthSchema = z.object({
  status: z.enum(['ok', 'degraded', 'error']),
  uptimeSeconds: z.number().optional(),
  uptime: z.number().optional(),
  timestamp: z.string(),
  database: z.union([healthDatabaseSchema, z.string()]).optional(),
  db: z.union([healthDatabaseSchema, z.string()]).optional(),
});

export interface ParsedHealthResponse {
  status: 'ok' | 'degraded' | 'error';
  database: {
    status: 'connected' | 'disconnected';
    driver: 'prisma' | 'memory' | 'unknown';
    latencyMs: number;
  };
  uptimeSeconds: number;
  timestamp: string;
}

/** Valida `GET /health` v2 normalizando el objeto `database` y `uptimeSeconds`. */
export function parseHealthResponse(raw: unknown): ParsedHealthResponse {
  const data = parseContract(rawHealthSchema, raw, 'GET /health');
  const rawDb = data.database ?? data.db;

  const database: ParsedHealthResponse['database'] =
    rawDb && typeof rawDb === 'object'
      ? { status: rawDb.status, driver: rawDb.driver, latencyMs: rawDb.latencyMs }
      : {
          status: rawDb === 'connected' || rawDb === 'up' ? 'connected' : 'disconnected',
          driver: 'unknown',
          latencyMs: 0,
        };

  return {
    status: data.status,
    database,
    uptimeSeconds: data.uptimeSeconds ?? data.uptime ?? 0,
    timestamp: data.timestamp,
  };
}

const rawBulkSchema = z.object({
  deletedCount: z.number().int().nonnegative().optional(),
  movedCount: z.number().int().nonnegative().optional(),
  totalRequested: z.number().int().nonnegative().optional(),
  successful: z.array(z.string()).optional(),
  failed: z.array(z.object({ id: z.string(), reason: z.string() })).optional(),
});

export interface ParsedBulkReport {
  totalRequested: number;
  processedCount: number;
  successful: string[];
  failed: Array<{ id: string; reason: string }>;
}

/** Valida respuestas de `bulk-delete` (`{ deletedCount }`) y `bulk-move` (`{ movedCount }`). */
export function parseBulkResponse(
  raw: unknown,
  requestedCount: number,
  requestedIds: string[] = []
): ParsedBulkReport {
  const data = parseContract(rawBulkSchema, raw, 'POST /*/bulk-*');
  const count = data.deletedCount ?? data.movedCount ?? data.successful?.length ?? 0;
  const successful = data.successful ?? (count > 0 ? requestedIds.slice(0, count) : []);
  return {
    totalRequested: data.totalRequested ?? requestedCount,
    processedCount: count,
    successful,
    failed: data.failed ?? [],
  };
}

const columnMetaValueSchema = z.union([
  z.string(),
  z.object({ label: z.string().optional(), description: z.string().optional() }),
]);

/** Normaliza `columnsMeta` aceptando objetos v2 (`{ label }`) y strings heredados. */
export function normalizeColumnsMeta(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const parsed = columnMetaValueSchema.safeParse(val);
    if (!parsed.success) continue;
    const text =
      typeof parsed.data === 'string'
        ? parsed.data.trim()
        : (parsed.data.label ?? parsed.data.description ?? '').trim();
    if (text) result[key] = text;
  }
  return result;
}

/** Convierte `Record<string, string>` al formato oficial v2 `{ label: string }`. */
export function serializeColumnsMetaV2(
  map: Record<string, string>
): Record<string, { label: string }> {
  const out: Record<string, { label: string }> = {};
  for (const [key, value] of Object.entries(map)) {
    const trimmed = value.trim();
    if (trimmed) out[key] = { label: trimmed };
  }
  return out;
}

const folderSharesSchema = z.object({
  shares: z.array(z.any()),
  aiManagerTarget: z.object({ id: z.string(), username: z.string() }).nullable().optional(),
});

export function parseFolderSharesResponse(raw: unknown): {
  shares: unknown[];
  aiManagerTarget: { id: string; username: string } | null;
} {
  const data = parseContract(folderSharesSchema, raw, 'GET /folders/:id/shares');
  return { shares: data.shares, aiManagerTarget: data.aiManagerTarget ?? null };
}

const pdfTextArtifactSchema = z.object({
  id: z.string().optional(),
  shortCode: z.string(),
  originalName: z.string().optional(),
  pageCount: z.number().int().nonnegative().optional(),
  totalPages: z.number().int().nonnegative().optional(),
  isScanned: z.boolean().optional(),
  pages: z.array(
    z.object({
      pageNumber: z.number().int().positive(),
      text: z.string(),
      charCount: z.number().int().nonnegative().optional(),
    })
  ),
});

export interface ParsedPdfTextArtifact {
  shortCode: string;
  originalName: string;
  pageCount: number;
  totalPages: number;
  isScanned: boolean;
  pages: Array<{ pageNumber: number; text: string; charCount: number }>;
}

/** Valida `GET /p/:short_code?format=text` exponiendo `pageCount` y `totalPages`. */
export function parsePdfTextArtifact(raw: unknown): ParsedPdfTextArtifact {
  const data = parseContract(pdfTextArtifactSchema, raw, 'GET /p/:short_code?format=text');
  const pages = data.pages.map((p) => ({
    pageNumber: p.pageNumber,
    text: p.text,
    charCount: p.charCount ?? p.text.length,
  }));
  const count = data.pageCount ?? data.totalPages ?? pages.length;
  return {
    shortCode: data.shortCode,
    originalName: data.originalName ?? data.shortCode,
    pageCount: count,
    totalPages: count,
    isScanned: Boolean(data.isScanned),
    pages,
  };
}
