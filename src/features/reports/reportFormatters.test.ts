import { describe, it, expect } from 'vitest';
import {
  buildReportPdfFilename,
  formatDeltaPct,
  formatHoursDuration,
  getDefaultReportPeriod,
  stepReportPeriod,
} from './reportFormatters';

describe('reportFormatters', () => {
  it('calcula el período actual por defecto en UTC para mensual y anual', () => {
    const now = new Date('2026-11-29T18:00:00.000Z');
    expect(getDefaultReportPeriod('month', now)).toBe('2026-11');
    expect(getDefaultReportPeriod('year', now)).toBe('2026');
  });

  it('avanza y retrocede meses cruzando cambio de año y años completos', () => {
    expect(stepReportPeriod('month', '2026-01', -1)).toBe('2025-12');
    expect(stepReportPeriod('month', '2026-12', 1)).toBe('2027-01');
    expect(stepReportPeriod('year', '2026', -1)).toBe('2025');
    expect(stepReportPeriod('year', '2026', 1)).toBe('2027');
  });

  it('formatea duraciones en horas/días y variaciones porcentuales limpiamente', () => {
    expect(formatHoursDuration(null)).toBe('—');
    expect(formatHoursDuration(8.5)).toBe('8,5 h');
    expect(formatHoursDuration(48)).toBe('2,0 d');
    expect(formatDeltaPct(18.2)).toBe('+18,2%');
    expect(formatDeltaPct(-5)).toBe('-5,0%');
    expect(formatDeltaPct(0)).toBe('0,0%');
    expect(formatDeltaPct(null)).toBe('Sin base');
  });

  it('sanitiza el nombre del archivo PDF descargado', () => {
    expect(buildReportPdfFilename('solicitud-ruralidad', '2026-11')).toBe(
      'Reporte_solicitud-ruralidad_2026-11.pdf'
    );
    expect(buildReportPdfFilename('Mi Form / Especial!', '2026')).toBe(
      'Reporte_mi-form-especial_2026.pdf'
    );
  });
});
