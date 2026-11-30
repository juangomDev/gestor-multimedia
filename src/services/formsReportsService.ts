import { apiClient } from './apiClient';
import type {
  FormAnalyticalReport,
  FormReportQueryParams,
  FormsReportsOverview,
} from '../types/reports';

const REPORTS_TIMEOUT_MS = 30_000;

function buildReportQueryString(params?: FormReportQueryParams): string {
  if (!params) return '';
  const qs = new URLSearchParams();
  if (params.periodType) qs.set('periodType', params.periodType);
  if (params.period && params.period.trim()) qs.set('period', params.period.trim());
  const text = qs.toString();
  return text ? `?${text}` : '';
}

/**
 * Cliente HTTP sin estado para los endpoints analíticos de reportes de formularios
 * en `monolith-backend` (`ADMIN` y `MANAGER`).
 */
export class FormsReportsService {
  /**
   * Obtiene el consolidado mensual o anual de todos los formularios visibles
   * (`GET /api/v1/forms/reports/overview`).
   */
  async getOverview(params?: FormReportQueryParams): Promise<FormsReportsOverview> {
    const qs = buildReportQueryString(params);
    return apiClient.get<FormsReportsOverview>(`/api/v1/forms/reports/overview${qs}`, {
      timeoutMs: REPORTS_TIMEOUT_MS,
    });
  }

  /**
   * Obtiene el reporte analítico verboso de un formulario individual por UUID o slug
   * (`GET /api/v1/forms/:id/report`).
   */
  async getFormReport(
    formIdOrSlug: string,
    params?: FormReportQueryParams
  ): Promise<FormAnalyticalReport> {
    const qs = buildReportQueryString(params);
    return apiClient.get<FormAnalyticalReport>(
      `/api/v1/forms/${encodeURIComponent(formIdOrSlug)}/report${qs}`,
      { timeoutMs: REPORTS_TIMEOUT_MS }
    );
  }
}

export const formsReportsService = new FormsReportsService();
