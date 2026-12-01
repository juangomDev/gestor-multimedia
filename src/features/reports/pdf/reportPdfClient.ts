import type { FormAnalyticalReport } from '../../../types/reports';
import { resolveAppAssetUrl } from '../../../core/config/routerBase';
import { triggerBlobDownload } from '../../forms/formHelpers';
import { buildReportPdfFilename } from '../reportFormatters';
import type { BuildFormReportPdfOptions } from './buildFormReportPdf';
import type { ReportPdfLogoAsset } from './pdfPrimitives';

let cachedLogoAsset: ReportPdfLogoAsset | null = null;
let inflightLogoPromise: Promise<ReportPdfLogoAsset | null> | null = null;

async function loadOptionalLogoAsset(): Promise<ReportPdfLogoAsset | null> {
  const rawUrl = (import.meta.env?.VITE_REPORT_LOGO_URL as string | undefined)?.trim();
  if (!rawUrl) return null;
  if (cachedLogoAsset) return cachedLogoAsset;

  const logoUrl = resolveAppAssetUrl(rawUrl, import.meta.env?.BASE_URL);
  if (!inflightLogoPromise) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    inflightLogoPromise = (async () => {
      try {
        const res = await fetch(logoUrl, { signal: controller.signal });
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || '';
        const format: 'PNG' | 'JPEG' =
          contentType.includes('jpeg') || contentType.includes('jpg') ? 'JPEG' : 'PNG';
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const asset: ReportPdfLogoAsset = {
          data: `data:image/${format.toLowerCase()};base64,${btoa(binary)}`,
          format,
        };
        cachedLogoAsset = asset;
        return asset;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
        inflightLogoPromise = null;
      }
    })();
  }
  return inflightLogoPromise;
}

/**
 * Genera el `Blob` del reporte analítico cargando `jsPDF` y `jspdf-autotable`
 * en un chunk diferido (`import()` dinámico) para mantener ligero el bundle inicial.
 */
export async function generateFormReportPdfBlobLazy(
  report: FormAnalyticalReport,
  options: BuildFormReportPdfOptions = {}
): Promise<Blob> {
  const [{ buildFormReportPdfBlob }, logo] = await Promise.all([
    import('./buildFormReportPdf'),
    options.logo !== undefined ? Promise.resolve(options.logo) : loadOptionalLogoAsset(),
  ]);
  return buildFormReportPdfBlob(report, { ...options, logo });
}

/** Genera y dispara la descarga directa del reporte PDF en el navegador. */
export async function downloadFormReportPdfLazy(
  report: FormAnalyticalReport,
  options: BuildFormReportPdfOptions = {}
): Promise<string> {
  const blob = await generateFormReportPdfBlobLazy(report, options);
  const filename = buildReportPdfFilename(report.form.slug, report.period.value);
  triggerBlobDownload(blob, filename);
  return filename;
}
