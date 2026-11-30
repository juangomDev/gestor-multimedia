import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { formsReportsService } from '../services/formsReportsService';
import type { FormReportQueryParams } from '../types/reports';
import { queryKeys } from './queryKeys';

const LIVE_REPORT_REFETCH_MS = 30_000;

/**
 * Consulta el resumen consolidado de todos los formularios visibles (`GET /api/v1/forms/reports/overview`).
 * Mantiene refresco automático cada 30s únicamente cuando el período consultado sigue abierto (`!isClosed`)
 * y la pestaña está activa; los períodos cerrados permanecen estáticos como foto al cierre.
 */
export function useFormsReportsOverviewQuery(
  params: FormReportQueryParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: queryKeys.forms.reportsOverview(params),
    queryFn: () => formsReportsService.getOverview(params),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      return data.period.isClosed ? false : LIVE_REPORT_REFETCH_MS;
    },
    refetchIntervalInBackground: false,
  });
}

/**
 * Consulta el reporte analítico completo de un formulario individual (`GET /api/v1/forms/:id/report`).
 * Refresca en vivo cada 30s solo en períodos abiertos (`!isClosed`) y se apoya en invalidación SSE.
 */
export function useFormAnalyticalReportQuery(
  formIdOrSlug: string | null | undefined,
  params: FormReportQueryParams,
  enabled: boolean = true
) {
  return useQuery({
    queryKey: queryKeys.forms.reportDetail(formIdOrSlug || '', params),
    queryFn: () => formsReportsService.getFormReport(formIdOrSlug!, params),
    enabled: Boolean(formIdOrSlug) && enabled,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return false;
      return data.period.isClosed ? false : LIVE_REPORT_REFETCH_MS;
    },
    refetchIntervalInBackground: false,
  });
}
