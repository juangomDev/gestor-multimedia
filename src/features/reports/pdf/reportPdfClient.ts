import type { FormAnalyticalReport } from '../../../types/reports';
import { triggerBlobDownload } from '../../forms/formHelpers';
import { buildReportPdfFilename } from '../reportFormatters';
import type { BuildFormReportPdfOptions } from './buildFormReportPdf';
import type { ReportPdfLogoAsset } from './pdfPrimitives';

let cachedLogoPromise: Promise<ReportPdfLogoAsset | null> | null = null;

async function loadOptionalLogoAsset(): Promise<ReportPdfLogoAsset | null> {
  const logoUrl = (import.meta.env?.VITE_REPORT_LOGO_URL as string | undefined)?.trim();
  if (!logoUrl) return null;

  if (!cachedLogoPromise) {
    cachedLogoPromise = (async () => {
      try {
        const res = await fetch(logoUrl);
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') || '';
        const format: 'PNG' | 'JPEG' = contentType.includes('jpeg') || contentType.includes('jpg') ? 'JPEG' : 'PNG';
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const b64 = btoa(binary);
        return { data: `data:image/${format.toLowerCase()};base64,${b64}`, format };
      } catch {
        return null;
      }
    })();
  }
  return cachedLogoPromise;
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
