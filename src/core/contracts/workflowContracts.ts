import { z } from 'zod';
import { parseContract } from '../http/zodParse';

const dispatchResponseSchema = z.object({
  dispatched: z.boolean(),
  statusCode: z.number().optional(),
  error: z.string().optional(),
  targetUrl: z.string().optional(),
  entryId: z.string().optional(),
  dispatchedAt: z.string().optional(),
});

export type ParsedDispatchResponse = z.infer<typeof dispatchResponseSchema>;

/** Valida `POST /api/v1/forms/entries/:id/dispatch` respetando `dispatched: false`. */
export function parseDispatchResponse(raw: unknown): ParsedDispatchResponse {
  return parseContract(dispatchResponseSchema, raw, 'POST /forms/entries/:id/dispatch');
}

const chatSourceSchema = z.object({
  type: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  title: z.string().optional(),
  tableName: z.string().optional(),
  pdfName: z.string().optional(),
  shortCode: z.string(),
  pageNumber: z.number().int().positive().optional(),
  pages: z.array(z.number().int().positive()).optional(),
  excerpt: z.string().optional(),
});

const chatAnswerSchema = z.object({
  answer: z.string(),
  foundInSystem: z.boolean().optional(),
  usedAi: z.boolean().optional(),
  cached: z.boolean().optional(),
  sources: z.array(chatSourceSchema).optional(),
});

export interface ParsedChatSource {
  type: 'TABLE' | 'PDF';
  id?: string;
  name: string;
  shortCode: string;
  pageNumber?: number;
  pages?: number[];
  excerpt?: string;
}

export interface ParsedChatAnswer {
  answer: string;
  foundInSystem: boolean;
  usedAi: boolean;
  cached: boolean;
  sources: ParsedChatSource[];
}

/** Valida `POST /api/v1/chat/ask` y `/api/v1/public/chat/ask` con `usedAi`, `name` y `pageNumber`. */
export function parseChatAnswer(raw: unknown): ParsedChatAnswer {
  const data = parseContract(chatAnswerSchema, raw, 'POST /chat/ask');
  const sources: ParsedChatSource[] = (data.sources ?? []).map((src) => {
    const inferredType =
      src.type?.toUpperCase() === 'PDF' || src.pageNumber !== undefined || Boolean(src.pages?.length)
        ? 'PDF'
        : 'TABLE';
    const pageNumber = src.pageNumber ?? src.pages?.[0];
    const pages = src.pages ?? (pageNumber !== undefined ? [pageNumber] : undefined);
    return {
      type: inferredType,
      id: src.id,
      name: src.name || src.title || src.tableName || src.pdfName || src.shortCode,
      shortCode: src.shortCode,
      pageNumber,
      pages,
      excerpt: src.excerpt,
    };
  });
  return {
    answer: data.answer,
    foundInSystem: Boolean(data.foundInSystem ?? true),
    usedAi: Boolean(data.usedAi),
    cached: Boolean(data.cached),
    sources,
  };
}

const rawNotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  read: z.boolean().optional(),
  isRead: z.boolean().optional(),
  resourceId: z.string().nullable().optional(),
  formId: z.string().nullable().optional(),
  folderId: z.string().nullable().optional(),
  createdAt: z.string(),
});

export type CanonicalNotificationType = 'FORM_ENTRY_NEW' | 'FORM_ENTRY_RESOLVED' | 'SYSTEM';

export interface ParsedNotification {
  id: string;
  type: CanonicalNotificationType;
  title: string;
  message: string;
  read: boolean;
  resourceId: string | null;
  formId: string | null;
  folderId: string | null;
  createdAt: string;
}

/** Normaliza una notificación (REST o SSE), reconociendo `FORM_ENTRY_NEW` y `FORM_ENTRY_CREATED`. */
export function parseNotificationItem(raw: unknown): ParsedNotification {
  const data = parseContract(rawNotificationSchema, raw, 'Notification');
  const upper = data.type.toUpperCase();
  const type: CanonicalNotificationType =
    upper === 'FORM_ENTRY_NEW' || upper === 'FORM_NEW_ENTRY' || upper === 'FORM_ENTRY_CREATED'
      ? 'FORM_ENTRY_NEW'
      : upper === 'FORM_ENTRY_RESOLVED'
      ? 'FORM_ENTRY_RESOLVED'
      : 'SYSTEM';

  return {
    id: data.id,
    type,
    title: data.title,
    message: data.message,
    read: Boolean(data.read ?? data.isRead ?? false),
    resourceId: data.resourceId ?? null,
    formId: data.formId ?? null,
    folderId: data.folderId ?? null,
    createdAt: data.createdAt,
  };
}
