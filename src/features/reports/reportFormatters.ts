import type { ReportPeriodType } from '../../types/reports';

const INT_FMT = new Intl.NumberFormat('es-ES');
const DEC1_FMT = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Devuelve el período UTC actual en formato `YYYY-MM` (mensual) o `YYYY` (anual). */
export function getDefaultReportPeriod(type: ReportPeriodType, now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  if (type === 'year') return String(year);
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/** Avanza o retrocede un período mensual (`YYYY-MM`) o anual (`YYYY`) en `delta` pasos. */
export function stepReportPeriod(
  type: ReportPeriodType,
  currentPeriod: string,
  delta: number
): string {
  if (type === 'year') {
    const parsed = parseInt(currentPeriod, 10);
    const year = Number.isFinite(parsed) ? parsed : new Date().getUTCFullYear();
    const next = Math.min(2100, Math.max(2000, year + delta));
    return String(next);
  }

  const match = /^(\d{4})-(\d{2})$/.exec(currentPeriod.trim());
  const now = new Date();
  const baseYear = match ? parseInt(match[1], 10) : now.getUTCFullYear();
  const baseMonth = match ? parseInt(match[2], 10) - 1 : now.getUTCMonth();

  const totalMonths = baseYear * 12 + baseMonth + delta;
  const nextYear = Math.min(2100, Math.max(2000, Math.floor(totalMonths / 12)));
  const nextMonth = ((totalMonths % 12) + 12) % 12;
  return `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
}

/** Formatea un entero con separador de miles en español. */
export function formatCount(value: number): string {
  return INT_FMT.format(Math.round(value));
}

/** Formatea un porcentaje con un decimal (o `—` si es nulo). */
export function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${DEC1_FMT.format(value)}%`;
}

/** Formatea una variación porcentual con signo explícito (`+18,2%`, `-5,0%`, `Sin base`). */
export function formatDeltaPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Sin base';
  const sign = value > 0 ? '+' : '';
  return `${sign}${DEC1_FMT.format(value)}%`;
}

/** Formatea duraciones en horas o días con 1 decimal (`8,5 h`, `2,0 d`, `—`). */
export function formatHoursDuration(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—';
  if (hours < 24) return `${DEC1_FMT.format(hours)} h`;
  return `${DEC1_FMT.format(hours / 24)} d`;
}

/** Formatea una fecha ISO legible en español (`29 nov 2026, 14:30`). */
export function formatIsoDateTimeEs(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** Formatea solo la fecha ISO en español (`30 nov 2026`). */
export function formatIsoDateEs(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** Construye el nombre de archivo sanitizado para la descarga del reporte PDF. */
export function buildReportPdfFilename(slug: string, periodValue: string): string {
  const cleanSlug =
    slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'formulario';
  const cleanPeriod = periodValue.trim().replace(/[^0-9a-zA-Z_-]+/g, '-');
  return `Reporte_${cleanSlug}_${cleanPeriod}.pdf`;
}

/** Devuelve años sugeridos para el selector anual alrededor del año seleccionado. */
export function buildSelectableYears(currentYear: number): number[] {
  const nowYear = new Date().getUTCFullYear();
  const maxYear = Math.max(nowYear, currentYear);
  const minYear = Math.min(nowYear - 4, currentYear - 2);
  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y--) {
    years.push(y);
  }
  return years;
}
