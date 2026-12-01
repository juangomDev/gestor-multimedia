/**
 * Extrae y normaliza un `shortCode` limpio a partir de texto libre o una URL pública
 * (`/i/:code`, `/t/:code`, `/p/:code`).
 */
export function normalizeShortCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = /\/[itp]\/([^/?#]+)/i.exec(trimmed);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }
  return trimmed.replace(/^\/+|\/+$/g, '').split(/[?#]/)[0]?.trim() ?? '';
}
