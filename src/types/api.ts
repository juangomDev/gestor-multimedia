/**
 * Respuesta diagnóstica del endpoint GET /health v2 enriquecida con latencia.
 */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  db: 'up' | 'down';
  storage?: 'writable' | 'unwritable';
  timestamp: string;
  latencyMs?: number;
  /** Estado detallado de base de datos en backend v2 (`prisma` o `memory`). */
  database?: {
    status: 'connected' | 'disconnected';
    driver: 'prisma' | 'memory' | 'unknown';
    latencyMs: number;
  };
  /** Segundos de actividad del proceso (`uptimeSeconds` en v2). */
  uptimeSeconds?: number;
  /** Alias heredado de `uptimeSeconds`. */
  uptime?: number;
}

/**
 * Metadatos de paginación para consultas tabulares server-side.
 */
export interface TablePaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

/**
 * Estilo visual calculado por el backend para una celda de hoja de cálculo.
 */
export interface TableCellStyle {
  bg?: string;
  backgroundColor?: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
}

/**
 * Opciones de consulta y filtrado dinámico server-side para `GET /t/:short_code`.
 */
export interface TableDataQueryOptions {
  /** Página solicitada (1-indexed). */
  page?: number;
  /** Cantidad de registros por página (1..500). */
  limit?: number;
  /** Búsqueda parcial de texto libre sin acentos en cualquier columna (`?search=`). */
  search?: string;
  /** Lista de columnas a proyectar separadas por coma o arreglo (`?select=id,name,code`). */
  select?: string | string[];
  /** Formato de respuesta (`json` paginado con metadatos o `rows` arreglo plano `[{...}]`). */
  format?: 'json' | 'rows';
  /** Si es `true`, solicita `cellStyles`, `merges` y `headers` multinivel de Excel. */
  includeStyles?: boolean;
  /** Filtros dinámicos por columna o alias de `columnsMeta` (ej. `{ father: '15' }`, `{ father: 'null' }`, `{ Estado: 'Miranda,Zulia' }`). */
  filters?: Record<string, string | number | null | undefined>;
}

/**
 * Estructura paginada devuelta al consultar registros y formato rico de un dataset (/t/:short_code).
 */
export interface PaginatedTableResponse {
  id?: string;
  shortCode?: string;
  tableName?: string;
  columns?: string[];
  headers?: string[][];
  merges?: string[];
  cellStyles?: Record<string, Record<string, TableCellStyle> | TableCellStyle>;
  metadataCard?: MetadataCard | null;
  data: Record<string, unknown>[];
  meta: TablePaginationMeta;
}

/**
 * Configuración de conectividad del cliente HTTP con monolith-backend.
 */
export interface ClientConfig {
  baseUrl: string;
}

// --- Tipos Canónicos v2 (alineados 1:1 con monolith-backend v2 y validados con Zod en src/core/contracts/) ---

export interface ApiFolder {
  id: string;
  name: string;
  type?: 'image' | 'table' | 'pdf' | 'container' | 'IMAGE' | 'TABLE' | 'PDF' | 'CONTAINER';
  parentId?: string | null;
  ownerId?: string | null;
  userId?: string;
  owner?: { id?: string; username?: string };
  color?: string | null;
  isSystem?: boolean;
  isPublic?: boolean;
  isPrivate?: boolean;
  itemCount?: number;
  permission?: 'READ' | 'WRITE' | 'OWNER' | null;
  myPermission?: 'READ' | 'RESOLVE' | 'EDIT' | 'ADMIN';
  createdAt?: string;
  updatedAt?: string;
}

export type Folder = ApiFolder;

export interface ApiFolderListResponse {
  folders: ApiFolder[];
  total?: number;
}

export interface ApiUpdateFolderInput {
  name?: string;
  parentId?: string | null;
  isPrivate?: boolean;
  color?: string | null;
}

export interface ApiFolderShare {
  id?: string;
  folderId?: string;
  userId: string;
  username?: string;
  role?: string;
  user?: { id?: string; username?: string; role?: string } | null;
  permission: 'READ' | 'RESOLVE' | 'EDIT' | 'WRITE';
  createdAt?: string;
}

export interface ApiImage {
  id: string;
  shortCode: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  folderId?: string | null;
  width?: number | null;
  height?: number | null;
  metadataCard?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
}

export interface MetadataCard {
  title?: string;
  description?: string;
  tags?: string[];
  unit?: string;
  columnsMeta?: Record<string, string>;
  hasSummaryRows?: boolean;
}

export type ApiUpdateTableMetadataInput = MetadataCard;

export interface ApiTable {
  id: string;
  shortCode: string;
  tableName: string;
  originalName?: string;
  mimeType?: string;
  sizeBytes: number;
  rowCount: number;
  columns?: string[];
  folderId?: string | null;
  metadataCard?: MetadataCard | null;
  isFormLiveTable?: boolean;
  sourceFormId?: string | null;
  url: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ApiUser {
  id: string;
  username: string;
  role: 'ADMIN' | 'MANAGER' | 'COLLABORATOR';
  isActive: boolean;
  profile?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
  managerId?: string | null;
  createdById?: string | null;
}

export type ApiUserProfile = ApiUser;

export interface ApiChatChartData {
  type?: string;
  title?: string;
  labels: string[];
  values: number[];
  percentages?: number[];
  unit?: string;
}

export interface ApiChatAnswer {
  answer: string;
  usedAi?: boolean;
  cached?: boolean;
  foundInSystem?: boolean;
  chartData?: ApiChatChartData | null;
  sources?: Array<{
    shortCode: string;
    tableName?: string;
    title?: string;
    originalName?: string;
    type?: 'table' | 'pdf';
    pages?: number[];
    pageNumber?: number;
    relevance?: number;
  }>;
}

export interface ApiChatAskInput {
  question: string;
  folderId?: string;
  shortCode?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface ApiChatSuggestionsResponse {
  suggestions: string[];
}

export interface ApiUpdateFormInput {
  title?: string;
  description?: string | null;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
  allowedStatuses?: string[];
  autoResolveWithAi?: boolean;
  aiPrompt?: string | null;
  isActive?: boolean;
}

export interface ApiDeleteFormResponse {
  id: string;
  deleted: boolean;
}
