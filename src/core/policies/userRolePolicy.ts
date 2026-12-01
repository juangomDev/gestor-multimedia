/** Expresión regular oficial de `username` en `monolith-backend` v2 (`users.schemas.ts`). */
export const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;

/** Valida si un `username` cumple exactamente el contrato del backend v2. */
export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username.trim());
}
